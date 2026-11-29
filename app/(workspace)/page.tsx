import {session} from "@/lib/db";
export default async function Home(){const {role}=await session();return <><p className="eyebrow">TRADE OPERATIONS</p><h1>Application tracker</h1><p>Your {role} workspace is connected.</p></>}
