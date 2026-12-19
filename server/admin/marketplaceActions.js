// Actions for the artist marketplace: one set for the store admin, one for a signed-in artist.
// Artist actions always work on the artist that belongs to the signed-in customer (from the
// server session), never on an id sent by the browser.
import { createActions, fetchOrders } from './actions.js';
import {
  applyRates, ARTIST_CATEGORIES, artistEarnings, cleanProductInput, createMarketplace, MAX_IMAGES, productTags, publicArtist,
  reviewState, slugify, TAG, textToHtml,
} from './marketplace.js';
import { ShopifyError } from './shopify.js';

const bad = (message, status = 400, code = 'bad_request') => new ShopifyError(message, { status, code });
const need = (cond, message) => {
  if (!cond) throw bad(message);
};
const clip = (v, n) => String(v ?? '').trim().slice(0, n);
const categoryName = (slug) => ARTIST_CATEGORIES.find((c) => c.slug === slug)?.name || '';

export function createMarketplaceActions(opts = {}) {
  const m = createMarketplace(opts);
  const store = createActions(opts);

  async function ordersForEarnings() {
    return fetchOrders(m.gql, { max: 250 });
  }

  async function applyProductContent(product, raw, { artist, content, review, editPending = false, files = null }) {
    // Used for: brand-new product, resubmitting a pending/rejected product, approving an edit.
    const input = {
      title: content.title,
      descriptionHtml: textToHtml(content.description),
      productType: categoryName(content.category),
      vendor: artist.storeName,
      tags: productTags(raw?.tags || [], { artistSlug: artist.slug, category: content.category, review, editPending }),
      files: files || content.images.map((originalSource, i) => ({ originalSource, contentType: 'IMAGE', alt: `${content.title} ${i + 1}` })),
    };
    return m.productSet(input, product ? { id: product.id } : null);
  }

  async function setVariant(product, { price, compareAtPrice }) {
    const data = await m.gql(
      `mutation MarketVariantUpdate($productId: ID!, $variants: [ProductVariantsBulkInput!]!) {
        productVariantsBulkUpdate(productId: $productId, variants: $variants) { productVariants { id } userErrors { field message } }
      }`,
      {
        productId: product.id,
        variants: [{ id: product.variantId, price: String(price), compareAtPrice: compareAtPrice == null ? null : String(compareAtPrice) }],
      }
    );
    const errs = data.productVariantsBulkUpdate?.userErrors || [];
    if (errs.length) throw bad(`Price save nahi hua: ${errs.map((e) => e.message).join('; ')}`);
  }

  async function setStock(product, stock) {
    if (!product.inventoryItemId || (product.tracked && product.stock === stock)) return;
    await store.stockSet({ inventoryItemId: product.inventoryItemId, quantity: stock, current: product.tracked ? product.stock : null, tracked: product.tracked });
  }

  /** Pending edits store file ids; give them display URLs (images: string[] for the UI). */
  async function withEditUrls(products) {
    const ids = products.flatMap((p) => (p.pendingEdit?.images || []).filter((i) => i && !i.url).map((i) => i.id));
    const urls = ids.length ? await m.fileUrls([...new Set(ids)]) : {};
    return products.map((p) => {
      if (!p.pendingEdit) return p;
      const images = (p.pendingEdit.images || []).map((i) => (typeof i === 'string' ? i : i.url || urls[i.id])).filter(Boolean);
      return { ...p, pendingEdit: { ...p.pendingEdit, images } };
    });
  }

  // ---------------------------------------------------------------- admin

  const admin = {
    async overview() {
      const [artists, products, config, payouts, orders] = await Promise.all([
        m.listArtists(),
        m.artistProducts(`tag:${TAG.marketplace}`),
        m.getConfig(),
        m.listPayouts(),
        ordersForEarnings(),
      ]);
      const earnings = artistEarnings({ orders, config, payouts });
      return { artists, products: await withEditUrls(products), config, payouts, earnings, categories: ARTIST_CATEGORIES };
    },

    async artistStatus({ id, status, remark = '' } = {}) {
      need(id, 'Artist missing.');
      need(['approved', 'rejected', 'suspended', 'pending'].includes(status), 'Unknown status.');
      if (status === 'rejected') need(clip(remark, 1000), 'Reject karne ki wajah likho.');
      const artists = await m.listArtists();
      const artist = artists.find((a) => a.id === id);
      need(artist, 'Artist nahi mila.');
      await m.updateObject(id, { status, remark: clip(remark, 1000) });
      // Suspended artist: hide their live products. Re-approved: show the approved ones again.
      if (status === 'suspended' || (status === 'approved' && artist.status === 'suspended')) {
        const products = await m.artistProducts(`tag:${TAG.artist(artist.slug)} AND tag:${TAG.approved}`);
        for (const p of products) {
          if (p.artist !== artist.slug) continue;
          if (status === 'suspended' && p.status === 'ACTIVE') {
            await m.setStatus(p.id, 'DRAFT');
          } else if (status === 'approved' && p.status === 'DRAFT' && p.review !== 'rejected') {
            await m.setStatus(p.id, 'ACTIVE');
            await m.publish(p.id);
          }
        }
      }
      return { ok: true };
    },

    async productReview({ id, decision, note = '' } = {}) {
      need(id, 'Product missing.');
      need(['approve', 'reject'].includes(decision), 'Unknown decision.');
      const text = clip(note, 1000);
      if (decision === 'reject') need(text, 'Reject karne ki wajah likho (artist ko dikhegi).');
      const { raw, product } = await m.getProduct(id);
      need(product.artist, 'Ye artist ka product nahi hai.');
      const artist = (await m.listArtists()).find((a) => a.slug === product.artist);
      need(artist, 'Is product ka artist nahi mila.');
      const state = reviewState(raw.tags);

      if (state === 'edit-pending') {
        if (decision === 'approve') {
          const edit = product.pendingEdit;
          need(edit && Array.isArray(edit.images) && edit.images.length, 'Edit ka data nahi mila.');
          const content = cleanProductInput({
            ...edit, images: [], price: product.price, compareAtPrice: product.compareAtPrice, stock: Math.max(0, product.stock),
          }, { requireImages: false });
          const files = edit.images.map((img) => ({ id: img.id }));
          await applyProductContent(product, raw, { artist, content, review: TAG.approved, files });
          await m.deleteMetafield(id, 'pending_edit');
          await m.deleteMetafield(id, 'review_note');
        } else {
          await m.setTags(id, [], [TAG.editPending]);
          await m.deleteMetafield(id, 'pending_edit');
          await m.setMetafields(id, { review_note: `Edit rejected: ${text}` });
        }
        return { ok: true };
      }

      if (decision === 'approve') {
        need(artist.status === 'approved', 'Pehle artist ko approve karo.');
        await m.setTags(id, [TAG.approved], [TAG.pending, TAG.rejected, TAG.editPending]);
        await m.setStatus(id, 'ACTIVE');
        await m.publish(id);
        await m.deleteMetafield(id, 'review_note');
      } else {
        await m.setTags(id, [TAG.rejected], [TAG.pending, TAG.approved, TAG.editPending]);
        if (product.status === 'ACTIVE') await m.setStatus(id, 'DRAFT');
        await m.setMetafields(id, { review_note: text });
      }
      return { ok: true };
    },

    async commission({ defaultRate, rates = {} } = {}) {
      const config = applyRates(await m.getConfig(), { defaultRate, rates }, m.now());
      await m.saveConfig(config);
      return { config };
    },

    async payoutAdd({ artist, amount, date, reference = '', note = '' } = {}) {
      need(artist, 'Artist choose karo.');
      const value = Number(amount);
      need(Number.isFinite(value) && value > 0, 'Amount sahi daalo.');
      need(/^\d{4}-\d{2}-\d{2}$/.test(String(date || '')), 'Date sahi daalo.');
      const artists = await m.listArtists();
      need(artists.some((a) => a.slug === artist), 'Artist nahi mila.');
      await m.createObject('artist_payout', {
        artist, amount: value.toFixed(2), date, reference: clip(reference, 150), note: clip(note, 1000),
      });
      return { ok: true };
    },

    async payoutDelete({ id } = {}) {
      need(id, 'Payout missing.');
      const payouts = await m.listPayouts();
      need(payouts.some((p) => p.id === id), 'Payout nahi mila.');
      await m.deleteObject(id);
      return { ok: true };
    },
  };

  // ---------------------------------------------------------------- artist

  async function myArtist(session) {
    const artists = await m.listArtists();
    return { artists, artist: artists.find((a) => a.customerId === session.customerId) || null };
  }

  async function approvedArtist(session) {
    const { artist } = await myArtist(session);
    if (!artist) throw bad('Pehle artist form bharo.', 403, 'not_artist');
    if (artist.status !== 'approved') throw bad('Aapka artist account abhi approved nahi hai.', 403, 'not_approved');
    return artist;
  }

  async function ownProduct(artist, id) {
    need(id, 'Product missing.');
    const got = await m.getProduct(id);
    // Ownership check: the product must carry this artist's tag.
    if (got.product.artist !== artist.slug) throw bad('Product nahi mila.', 404, 'not_found');
    return got;
  }

  const artistActions = {
    async me(_body, session) {
      const { artist } = await myArtist(session);
      return { email: session.email, artist, categories: ARTIST_CATEGORIES, maxImages: MAX_IMAGES };
    },

    async apply(body = {}, session) {
      const { artists, artist } = await myArtist(session);
      const storeName = clip(body.storeName, 60);
      const name = clip(body.name, 80);
      const phone = clip(body.phone, 20);
      need(name.length >= 2, 'Apna naam likho.');
      need(storeName.length >= 2, 'Store / brand ka naam likho.');
      need(phone.replace(/\D/g, '').length >= 10, '10-digit mobile number daalo.');
      const fields = {
        name, phone, city: clip(body.city, 80), instagram: clip(body.instagram, 200), bio: clip(body.bio, 1000),
        upi_id: clip(body.upiId, 100), email: session.email,
        seller_type: body.sellerType === 'vendor' ? 'vendor' : 'artist',
      };
      if (artist) {
        need(['pending', 'rejected'].includes(artist.status), 'Aapka account pehle se approved hai. Profile mein badlav karo.');
        await m.updateObject(artist.id, { ...fields, store_name: storeName, status: 'pending', remark: '' });
        return { ok: true };
      }
      let slug = slugify(storeName) || 'artist';
      if (slug === 'product' || slug === 'products' || slug === 'admin') slug = `${slug}-studio`;
      const taken = new Set(artists.map((a) => a.slug));
      let unique = slug;
      for (let i = 2; taken.has(unique); i += 1) unique = `${slug}-${i}`;
      await m.createObject('artist_profile', {
        ...fields, customer_id: session.customerId, store_name: storeName, slug: unique, status: 'pending', remark: '',
      });
      return { ok: true };
    },

    async profileSave(body = {}, session) {
      const { artist } = await myArtist(session);
      need(artist, 'Pehle artist form bharo.');
      const phone = clip(body.phone, 20);
      need(phone.replace(/\D/g, '').length >= 10, '10-digit mobile number daalo.');
      await m.updateObject(artist.id, {
        phone, city: clip(body.city, 80), instagram: clip(body.instagram, 200), bio: clip(body.bio, 1000), upi_id: clip(body.upiId, 100),
      });
      return { ok: true };
    },

    async upload({ dataUrl, filename } = {}, session) {
      await approvedArtist(session);
      return { url: await m.uploadImage(dataUrl, filename) };
    },

    async productsList(_body, session) {
      const artist = await approvedArtist(session);
      const products = (await m.artistProducts(`tag:${TAG.artist(artist.slug)}`)).filter((p) => p.artist === artist.slug);
      return { products: await withEditUrls(products) };
    },

    async productSave(body = {}, session) {
      const artist = await approvedArtist(session);
      const content = cleanProductInput(body);

      if (!body.id) {
        const locationId = await m.primaryLocationId();
        const input = {
          title: content.title,
          descriptionHtml: textToHtml(content.description),
          productType: categoryName(content.category),
          vendor: artist.storeName,
          status: 'DRAFT',
          tags: productTags([], { artistSlug: artist.slug, category: content.category, review: TAG.pending }),
          productOptions: [{ name: 'Title', values: [{ name: 'Default Title' }] }],
          variants: [{
            optionValues: [{ optionName: 'Title', name: 'Default Title' }],
            price: String(content.price),
            compareAtPrice: content.compareAtPrice == null ? null : String(content.compareAtPrice),
            inventoryItem: { tracked: true },
            inventoryQuantities: [{ locationId, name: 'available', quantity: content.stock }],
          }],
          files: content.images.map((originalSource, i) => ({ originalSource, contentType: 'IMAGE', alt: `${content.title} ${i + 1}` })),
        };
        const created = await m.productSet(input);
        return { ok: true, id: created.id, review: 'pending' };
      }

      const { raw, product } = await ownProduct(artist, body.id);
      // Price and stock change straight away (no approval needed).
      await setVariant(product, content);
      await setStock(product, content.stock);

      if (product.review === 'approved' || product.review === 'edit-pending') {
        const changed =
          content.title !== product.title ||
          content.description !== product.description ||
          content.category !== product.category ||
          JSON.stringify(content.images) !== JSON.stringify(product.images);
        if (changed) {
          // Live product stays as it is until the admin approves this edit. Photos become
          // Shopify files now: existing ones by id, new uploads saved straight away.
          const [withUrls] = await withEditUrls([product]);
          const known = new Map([
            ...product.media.filter((x) => x.url).map((x) => [x.url, x.id]),
            ...(product.pendingEdit?.images || []).map((img, i) => [withUrls.pendingEdit.images[i], img.id]),
          ]);
          const fresh = content.images.filter((u) => !known.has(u));
          const created = await m.createFiles(fresh);
          fresh.forEach((u, i) => known.set(u, created[i]?.id));
          const images = content.images.map((u) => ({ id: known.get(u), url: /^https:\/\/cdn\.shopify\.com\//.test(u) ? u : null }));
          need(images.every((i) => i.id), 'Photo save nahi hui. Dobara upload karo.');
          await m.setMetafields(product.id, {
            pending_edit: JSON.stringify({ title: content.title, description: content.description, category: content.category, images }),
          });
          await m.setTags(product.id, [TAG.editPending], []);
          return { ok: true, id: product.id, review: 'edit-pending' };
        }
        return { ok: true, id: product.id, review: product.review };
      }

      // Pending or rejected product: update it and send it back to the queue.
      await applyProductContent(product, raw, { artist, content, review: TAG.pending });
      await m.deleteMetafield(product.id, 'review_note');
      return { ok: true, id: product.id, review: 'pending' };
    },

    async orders(_body, session) {
      const artist = await approvedArtist(session);
      const [orders, config, payouts] = await Promise.all([ordersForEarnings(), m.getConfig(), m.listPayouts()]);
      const mine = payouts.filter((p) => p.artist === artist.slug).map(({ id, amount, date, reference }) => ({ id, amount, date, reference }));
      const earnings = artistEarnings({ orders, config, payouts: mine.map((p) => ({ ...p, artist: artist.slug })), slugs: [artist.slug] });
      return {
        summary: earnings.artists[artist.slug] || { sales: 0, commission: 0, earning: 0, payable: 0, pending: 0, paidOut: 0, balance: 0, lines: 0 },
        lines: earnings.lines.map(({ artist: _a, ...rest }) => rest),
        payouts: mine,
        artist: publicArtist(artist),
      };
    },
  };

  // Public list for the /artists page: approved artists only, no contact or payout details.
  const directory = async () => ({
    artists: (await m.listArtists()).filter((a) => a.status === 'approved').map(publicArtist),
  });

  return { admin, artist: artistActions, directory };
}
