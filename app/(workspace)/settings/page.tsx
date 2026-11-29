import { logout } from "@/app/login/actions";
import { session } from "@/lib/db";
import { Button } from "@/components/ui/button";
export default async function Settings() {
  const { role, user } = await session();
  return (
    <>
      <p className="eyebrow">WORKSPACE</p>
      <h1>Settings</h1>
      <section className="card stack">
        <h2>Account</h2>
        <p>
          {user.email} · {role}
        </p>
        <form action={logout}>
          <Button secondary>Exit demo</Button>
        </form>
      </section>
    </>
  );
}
