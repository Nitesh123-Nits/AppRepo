import { Admin } from "@/components/Admin";
import { PageHead } from "@/components/ui";
export const metadata = { title: "Administration", robots: { index: false } };
export default function Page() { return <div className="wrap"><PageHead title="Administration" /><Admin /></div>; }
