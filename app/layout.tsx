import { ClerkProvider } from "@clerk/nextjs";
import { Analytics } from "@vercel/analytics/next";

import "./globals.css";

export const metadata = {
  title: "Momentuhm.app",
  description: "Your progress. Your pride.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ClerkProvider
      localization={{
        formFieldHintText__optional: " ",
        signIn: {
          start: {
            title: "Welcome back",
            subtitle: "Sign in to continue",
          },
        },
        signUp: {
          start: {
            title: "Create your account",
            subtitle: "Get started with Momentuhm.app",
          },
        },
      }}
    >
      <html lang="en" suppressHydrationWarning>
        <head>
          {/* Apply the saved theme before first paint (app pages only). */}
          <script
            dangerouslySetInnerHTML={{
              __html:
                "try{var t=localStorage.getItem('momentuhm-theme');if(t&&t!=='default'&&/^[a-z]+$/.test(t)&&location.pathname.indexOf('/app')===0){document.documentElement.setAttribute('data-theme',t);document.documentElement.setAttribute('data-mode',localStorage.getItem('momentuhm-mode')==='dark'?'dark':'light')}}catch(e){}",
            }}
          />
        </head>
        <body>
          {children}
          <Analytics />
        </body>
      </html>
    </ClerkProvider>
  );
}