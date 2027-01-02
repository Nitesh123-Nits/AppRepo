import { Matcher } from "@/components/Matcher";
import { PageHead } from "@/components/ui";
export const metadata = { title: "Match my project", description: "Describe your project and get the engineering skills it needs, each with a reason." };
export default function Page() { return <div className="wrap"><PageHead title="Match my project">Say what you are building. You get the skills it needs, each with the reason.</PageHead><Matcher /></div>; }
