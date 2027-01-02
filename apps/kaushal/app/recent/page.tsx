import { Recent } from "@/components/Lists";
import { PageHead } from "@/components/ui";
export const metadata = { title: "Recently published", description: "New skills and new versions." };
export default function Page() { return <div className="wrap"><PageHead title="Recently published">New skills and new versions, newest first.</PageHead><Recent /></div>; }
