import { Ranked } from "@/components/Lists";
import { PageHead } from "@/components/ui";
export const metadata = { title: "Trending skills", description: "Most downloaded in the last seven days." };
export default function Page() { return <div className="wrap"><PageHead title="Trending">Most downloaded in the last seven days. Each visitor counts once a day.</PageHead><Ranked sort="trending" /></div>; }
