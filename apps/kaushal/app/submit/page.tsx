import { Suspense } from "react";
import { Editor } from "@/components/Editor";
import { PageHead } from "@/components/ui";
export const metadata = { title: "Submit a skill", description: "Write an engineering skill, check it against the standard, and share it." };
export default function Page() { return <div className="wrap"><PageHead title="Submit a skill">Teach one thing well. Good skills contain rules that a reviewer could check, and reasons for the ones that surprise.</PageHead><Suspense><Editor /></Suspense></div>; }
