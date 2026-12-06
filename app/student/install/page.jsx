import { Head, Section } from "@/components/ui";
import { InstallButton } from "@/components/install";
export const metadata = { title: "Install the student app" };

export default function Page() {
  return (
    <>
      <Head
        title="Install the student app"
        sub="Open your assessments and marksheet from your home screen."
      />
      <InstallButton />
      <Section title="iPhone or iPad">
        <ol>
          <li>Open the student portal in Safari.</li>
          <li>
            Tap Share, then Add to Home Screen. Use More if the option is
            hidden.
          </li>
          <li>Enable Open as Web App if offered, then tap Add.</li>
        </ol>
      </Section>
      <Section title="Android or desktop">
        <ol>
          <li>Open the student portal in Chrome or Edge.</li>
          <li>
            Use the install button above when available, or open the browser
            menu and select Install app or Add to Home screen.
          </li>
          <li>Confirm, then open Folio Student from your apps.</li>
        </ol>
      </Section>
      <Section title="Using the app">
        <p>
          Sign in with your student account. An internet connection is required
          to upload files and view private records. An offline screen appears
          when the connection is lost.
        </p>
        <p>
          Use a normal browser window over HTTPS or localhost. Private browsing
          can disable installation. If your browser has no install option, open
          the portal in a supported browser.
        </p>
      </Section>
    </>
  );
}
