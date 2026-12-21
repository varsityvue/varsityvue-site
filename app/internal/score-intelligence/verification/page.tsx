import { redirect } from "next/navigation";
import { requireActiveMember } from "@/lib/member-access";
import FinalDesk, {type Desk} from "./FinalDesk";

export const metadata = { title:"Final score verification", robots:{index:false,follow:false} };

export default async function VerificationPage({searchParams}:{searchParams:Promise<{game?:string;view?:string}>}) {
  const {supabase,userId} = await requireActiveMember();
  const {data:roles} = await supabase.from("user_roles").select("role").eq("user_id",userId);
  if (!roles?.some(r=>r.role==="admin" || r.role==="moderator")) redirect("/account");
  const {game,view} = await searchParams;
  const category = ["exceptions","eligible","published"].includes(view ?? "") ? view! : "recent";
  const {data,error} = await supabase.rpc("final_verification_desk",{game_filter:game?.slice(0,200)||null,category});
  if (error || !data) return <main className="p-8" role="alert">Final verification history is unavailable.</main>;
  return <main className="min-h-screen bg-[#050505]"><FinalDesk desk={data as Desk} game={game} view={category}/></main>;
}
