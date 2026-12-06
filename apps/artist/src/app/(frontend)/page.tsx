import {getPublished} from '../../content/queries';
import {buildContentList, parseContentFilter} from '../../content/listing';
import {pageSEO} from '../../seo/page-seo';
import {SEO} from '../../components/SEO/SEO';
import {ContentList} from '../../components/ContentList/ContentList';

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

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

export default async function Home({searchParams}: Props) {
  const [items, resolvedSearchParams] = await Promise.all([
    getHomeItems(),
    searchParams,
  ]);
  const initialFilter = parseContentFilter(resolvedSearchParams.filter);
  const seo = await pageSEO({kind: 'home', items});

  return (
    <main className="u-container">
      <SEO graph={seo.graph} />
      <ContentList items={items} initialFilter={initialFilter} />
    </main>
  );
}
