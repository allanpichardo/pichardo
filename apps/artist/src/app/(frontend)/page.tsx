import {getPublished} from '../../content/queries';
import {buildContentList} from '../../content/listing';
import {pageSEO} from '../../seo/page-seo';
import {SEO} from '../../components/SEO/SEO';
import {CPPN} from '../../components/CPPN/CPPN';
import {ContentList} from '../../components/ContentList/ContentList';

async function getHomeItems() {
  const [works, events, posts] = await Promise.all([
    getPublished('works'),
    getPublished('events'),
    getPublished('posts'),
  ]);
  return buildContentList({works, events, posts});
}

export async function generateMetadata() {
  const items = await getHomeItems();
  return (await pageSEO({kind: 'home', items})).metadata;
}

export default async function Home() {
  const items = await getHomeItems();
  const seo = await pageSEO({kind: 'home', items});

  return (
    <>
      <CPPN />
      <main className="u-container">
        <SEO graph={seo.graph} />
        <ContentList items={items} />
      </main>
    </>
  );
}
