import { redirect } from "next/navigation";
import LoginForm from "@/components/LoginForm";
import Snow from "@/components/Snow";
import { Holly, Mistletoe } from "@/components/Decor";
import { currentUser } from "@/server/auth";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const user = await currentUser();
  if (user) redirect(user.role === "admin" ? "/admin" : "/");
  return (
    <main className="login">
      <Snow count={50} />
      <Mistletoe className="mistletoe" />
      <div className="login-card">
        <Holly className="" />
        <h1>Para Shari</h1>
        <p>Tu calendario de adviento te está esperando.</p>
        <LoginForm />
      </div>
    </main>
  );
}
