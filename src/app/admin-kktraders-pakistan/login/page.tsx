import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import logo from "../../../../public/images/brand/logo.webp";
import { LoginForm } from "@/components/admin/login-form";
import { SpeedLines } from "@/components/effects/speed-lines";
import { ADMIN_PATH } from "@/config/admin";
import { isAdmin } from "@/lib/auth";

export const metadata: Metadata = { title: "Log in" };

async function SkipWhenLoggedIn() {
  if (await isAdmin()) redirect(ADMIN_PATH);
  return null;
}

export default function LoginPage() {
  return (
    <main className="on-navy relative isolate grid min-h-dvh flex-1 items-center overflow-hidden bg-navy-900 text-white lg:grid-cols-[1.2fr_1fr]">
      <Suspense>
        <SkipWhenLoggedIn />
      </Suspense>
      <div aria-hidden className="aurora -z-10" />
      <div className="absolute inset-0 -z-10">
        <SpeedLines />
      </div>
      <div
        aria-hidden
        className="k-arm absolute bottom-0 left-0 -z-10 hidden h-full w-[52%] opacity-95 lg:block"
      />
      <p className="animate-rise hidden self-end p-14 font-display text-6xl leading-[1.05] font-semibold italic xl:text-7xl lg:block">
        Your shop,
        <br />
        in your hands.
      </p>
      <div className="p-4 sm:p-8">
        <div className="animate-rise mx-auto w-full max-w-md rounded-2xl bg-white p-7 text-ink shadow-2xl sm:p-9">
          <Image src={logo} alt="K&K Traders" sizes="180px" loading="eager" className="h-16 w-auto" />
          <h1 className="mt-6 text-3xl font-semibold italic">Admin login</h1>
          <LoginForm />
          <Link href="/" className="link mt-6 inline-block">
            Back to the website
          </Link>
        </div>
      </div>
    </main>
  );
}
