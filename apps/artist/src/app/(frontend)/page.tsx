import {getPublished} from '../../content/queries';
import {sortWorksByYear} from '../../content/works';
import {pageSEO} from '../../seo/page-seo';
import {SEO} from '../../components/SEO/SEO';
import {CPPN} from '../../components/CPPN/CPPN';
import {WorkList} from '../../components/WorkList/WorkList';

export async function generateMetadata() {
  const works = sortWorksByYear(await getPublished('works'));
  return (await pageSEO({kind: 'home', works})).metadata;
}

export default async function Home() {
  const works = sortWorksByYear(await getPublished('works'));
  const seo = await pageSEO({kind: 'home', works});

  return (
    <>
      <CPPN />
      <main className="u-container">
        <SEO graph={seo.graph} />
        <WorkList works={works} />
      </main>
    </>
  );
}
