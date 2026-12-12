import type { ReactNode } from "react";

import {
  requireAdministratorPage,
} from "../../lib/auth/permissions";

export const dynamic = "force-dynamic";

export const revalidate = 0;

export const metadata = {
  title: {
    default: "Operations Command Center | Carolina REO",
    template: "%s | Carolina REO",
  },
  robots: {
    index: false,
    follow: false,
  },
};

export default async function AdminLayout({
  children,
}: {
  children: ReactNode;
}) {
  await requireAdministratorPage();

  return <>{children}</>;
}
