import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowRight, BookOpen, Clock } from 'lucide-react';
import { Breadcrumbs } from '../components/Common';
import { Seo, SITE, breadcrumbSchema } from '../lib/seo';
import { blogListSchema, blogPostingSchema, BLOG_DESCRIPTION } from '../lib/structuredData';
import { GUIDES } from '../data/guides';
import { fetchPost, fetchPosts } from '../lib/contentApi';
import { NotFound } from './Info';

const longDate = (iso) => (iso ? new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }) : '');

/** Load once; { data, error } with data undefined while loading. */
function useLoad(load, key) {
  const [state, setState] = useState({ key: null, data: undefined, error: null });
  useEffect(() => {
    let alive = true;
    load()
      .then((data) => alive && setState({ key, data, error: null }))
      .catch((error) => alive && setState({ key, data: null, error }));
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reload only when the key changes
  }, [key]);
  return state.key === key ? state : { data: undefined, error: null };
}

/** /blog: posts written in the admin, then the built-in gift guides. */
export function BlogIndex() {
  const { data: posts, error } = useLoad(fetchPosts, 'posts');
  const list = posts || [];
  return (
    <div className="container lp-page blog-page">
      <Seo
        title="Blog: Gift Ideas, Guides & Stories"
        description={BLOG_DESCRIPTION}
        path="/blog"
        pageType="CollectionPage"
        schema={[
          breadcrumbSchema([{ name: 'Home', path: '/' }, { name: 'Blog', path: '/blog' }]),
          ...(list.length ? [blogListSchema(list)] : []),
        ]}
      />
      <Breadcrumbs items={[{ label: 'Blog' }]} />
      <header className="lp-hero">
        <h1>The Preeti &amp; You blog</h1>
        <p className="lp-answer">Gift ideas, how-tos and stories behind our handmade and personalised gifts.</p>
      </header>

      {posts === undefined && !error && <div className="blog-cards blog-cards-loading" aria-busy="true">{[0, 1, 2].map((i) => <div key={i} className="blog-card-skeleton" />)}</div>}
      {list.length > 0 && (
        <div className="blog-cards">
          {list.map((p, i) => (
            <Link key={p.handle} to={`/blog/${p.handle}`} className={`blog-card ${i === 0 ? 'blog-card-lead' : ''}`}>
              {p.image && <img src={p.image.url} alt={p.image.alt || ''} loading={i < 3 ? 'eager' : 'lazy'} />}
              <div>
                <small>{longDate(p.publishedAt)} · {p.readingMinutes} min read</small>
                <h2>{p.title}</h2>
                <p>{p.excerpt}</p>
                <span className="blog-more">Read more <ArrowRight size={14} aria-hidden="true" /></span>
              </div>
            </Link>
          ))}
        </div>
      )}

      <section className="lp-section">
        <h2>Gift guides</h2>
        <div className="lp-guide-cards">
          {GUIDES.map((g) => (
            <Link key={g.slug} to={`/guides/${g.slug}`} className="lp-guide-card">
              <BookOpen size={18} aria-hidden="true" />
              <b>{g.title}</b>
              <span>{g.description}</span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}

/** /blog/<handle> */
export function BlogPost() {
  const { handle } = useParams();
  const { data: post, error } = useLoad(() => fetchPost(handle), handle);
  const { data: posts } = useLoad(fetchPosts, 'posts');

  if (post === null && !error) return <NotFound />;
  if (!post) {
    return (
      <div className="container lp-page lp-article" aria-busy={!error}>
        <Seo title="Blog" path={`/blog/${handle}`} />
        {error ? (
          <p className="lp-answer">This post could not load right now. <Link to="/blog">See all posts</Link>.</p>
        ) : (
          <div className="blog-skeleton"><span /><span /><span /></div>
        )}
      </div>
    );
  }

  const path = `/blog/${post.handle}`;
  const more = (posts || []).filter((p) => p.handle !== post.handle).slice(0, 3);
  return (
    <div className="container lp-page lp-article blog-page">
      <Seo
        title={post.seoTitle || post.title}
        description={post.seoDescription || post.excerpt}
        image={post.image?.url}
        path={path}
        type="article"
        schema={[
          blogPostingSchema(post),
          breadcrumbSchema([{ name: 'Home', path: '/' }, { name: 'Blog', path: '/blog' }, { name: post.title, path }]),
        ]}
      />
      <Breadcrumbs items={[{ label: 'Blog', to: '/blog' }, { label: post.title }]} />
      <article>
        <header className="lp-hero blog-post-head">
          <h1>{post.title}</h1>
          <p className="lp-byline">
            By {post.author} · <time dateTime={post.publishedAt}>{longDate(post.publishedAt)}</time>
            {' · '}<Clock size={13} aria-hidden="true" /> {post.readingMinutes} min read
          </p>
          {post.excerpt && <p className="blog-lede quick-answer">{post.excerpt}</p>}
        </header>
        {post.image && <img className="blog-cover-img" src={post.image.url} alt={post.image.alt || post.title} />}
        {/* Cleaned on the server with an allow-list (server/admin/sanitize.js) before it is sent. */}
        <div className="blog-prose" dangerouslySetInnerHTML={{ __html: post.body }} />
        {post.tags.length > 0 && <p className="blog-tag-row">{post.tags.map((t) => <span key={t}>#{t}</span>)}</p>}
      </article>

      <aside className="lp-section blog-cta">
        <h2>Make it personal</h2>
        <p>Photo frames, polaroids, jewellery and hampers made with your photos and words, delivered across India.</p>
        <p><Link className="btn btn-primary" to="/shop">Shop gifts <ArrowRight size={15} /></Link> <a className="btn btn-outline" href={SITE.whatsapp} target="_blank" rel="noreferrer">Ask on WhatsApp</a></p>
      </aside>

      {more.length > 0 && (
        <section className="lp-section">
          <h2>More from the blog</h2>
          <div className="blog-cards">
            {more.map((p) => (
              <Link key={p.handle} to={`/blog/${p.handle}`} className="blog-card">
                {p.image && <img src={p.image.url} alt={p.image.alt || ''} loading="lazy" />}
                <div>
                  <small>{longDate(p.publishedAt)}</small>
                  <h3>{p.title}</h3>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
