import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Head } from "nextra/components";
import { getPageMap } from "nextra/page-map";
import { Footer, Layout, Navbar } from "nextra-theme-docs";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { Logo } from "../components/logo";
import "nextra-theme-docs/style.css";

const REPO = "https://github.com/jaescalo/terraform-training-docs";

export const metadata: Metadata = {
  title: {
    default: "Terraform Training",
    template: "%s – Terraform Training",
  },
  description: "A Terraform Training by Akamai Advanced Solutions Team",
  icons: { icon: "/favicon.ico" },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: REPO,
    title: "Terraform Training",
    description: "A Terraform Training by Akamai Advanced Solutions Team",
  },
};

const navbar = <Navbar logo={<Logo />} projectLink={REPO} />;

const footer = (
  <Footer>2024 Advanced Solutions Team - Akamai Technical Documentation</Footer>
);

export default async function RootLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <html lang="en" dir="ltr" suppressHydrationWarning>
      <Head />
      <body>
        <Layout
          navbar={navbar}
          footer={footer}
          pageMap={await getPageMap()}
          docsRepositoryBase={`${REPO}/tree/main`}
          sidebar={{ defaultMenuCollapseLevel: 1, toggleButton: true }}
        >
          {children}
        </Layout>
        <SpeedInsights />
      </body>
    </html>
  );
}
