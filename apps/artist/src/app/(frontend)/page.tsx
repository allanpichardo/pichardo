import {pageSEO} from '../../seo/page-seo';
import {SEO} from '../../components/SEO/SEO';
import {ParticleSphere} from '../../components/ParticleSphere/ParticleSphere';

export async function generateMetadata() {
  return (await pageSEO({kind: 'home'})).metadata;
}

export default async function Home() {
  const seo = await pageSEO({kind: 'home'});

  return (
    <>
      <SEO graph={seo.graph} />
      <ParticleSphere />
    </>
  );
}
