import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Forgot password · Multi-Tenant POS" };

// Accounts are created by administrators, so password resets are too:
//  - Cashiers → their Shop Admin
//  - Shop Admins → the platform (Super Admin)
// A self-service email reset can be added once Supabase email is configured.
export default function ForgotPasswordPage() {
  return (
    <>
      <h1 className="text-lg font-semibold text-slate-900">Forgot your password?</h1>
      <div className="mt-3 space-y-3 text-sm text-slate-600">
        <p>For security, passwords are reset by an administrator:</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            <span className="font-medium text-slate-800">Cashiers:</span> ask your shop owner or
            manager.
          </li>
          <li>
            <span className="font-medium text-slate-800">Shop owners:</span> contact the platform
            administrator.
          </li>
        </ul>
      </div>
      <p className="mt-6 text-center text-sm">
        <Link href="/login" className="text-slate-600 underline-offset-4 hover:underline">
          Back to sign in
        </Link>
      </p>
    </>
  );
}
