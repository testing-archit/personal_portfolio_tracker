import { PageList, SitePage } from "@/components/site/page";
import { pageMeta, pagesOf } from "@/lib/site";

const PATH = "/guides";
export const metadata = pageMeta(PATH);

export default function Page() {
  return <SitePage path={PATH} heading="Guides" answer="Short answers to the things fund apps mention but rarely explain. Each one starts with the answer, then shows it with numbers."><PageList paths={pagesOf("guide").map((page) => page.path)} /></SitePage>;
}
