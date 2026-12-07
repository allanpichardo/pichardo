import {buildLlmsTxt} from '../../../seo/llms';
import {loadLlmsInput, markdownResponse} from '../../../seo/llms-data';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  return markdownResponse(buildLlmsTxt(await loadLlmsInput()));
}
