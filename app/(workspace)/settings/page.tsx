import { logout } from "@/app/login/actions";
import { session } from "@/lib/db";
import { Button } from "@/components/ui/button";
export default async function Settings() {
  const { role, user } = await session();
  return (
    <div className="tp-body">
      <div className="tp-titlerow">
        <h1>Settings</h1>
      </div>
      <section className="card stack">
        <h2>Account</h2>
        <p>
          {user.email} · {role}
        </p>
        <form action={logout}>
          <Button secondary>Exit demo</Button>
        </form>
      </section>
    </div>
  );
}
