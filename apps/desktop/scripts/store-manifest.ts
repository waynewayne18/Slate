import { STORE } from "../src/store.ts";

/** The oldest Windows that Electron runs on, and the newest one Snow Study was tried on. */
const OLDEST = "10.0.17763.0", TRIED = "10.0.26100.0";

/** What Windows and the Store read about the app: https://learn.microsoft.com/en-us/uwp/schemas/appxpackage/uapmanifestschema/schema-root */
export function manifest(version: string): string {
  if (version.startsWith("0.")) throw new Error("A version in the Store can't start with 0.");
  return `<?xml version="1.0" encoding="utf-8"?>
<Package xmlns="http://schemas.microsoft.com/appx/manifest/foundation/windows10" xmlns:uap="http://schemas.microsoft.com/appx/manifest/uap/windows10" xmlns:rescap="http://schemas.microsoft.com/appx/manifest/foundation/windows10/restrictedcapabilities" IgnorableNamespaces="uap rescap">
  <Identity Name="${STORE.name}" Publisher="${STORE.publisher}" Version="${version}.0" ProcessorArchitecture="x64" />
  <Properties>
    <DisplayName>${STORE.title}</DisplayName>
    <PublisherDisplayName>${STORE.publisherName}</PublisherDisplayName>
    <Logo>images\\StoreLogo.png</Logo>
  </Properties>
  <Dependencies><TargetDeviceFamily Name="Windows.Desktop" MinVersion="${OLDEST}" MaxVersionTested="${TRIED}" /></Dependencies>
  <Resources><Resource Language="en-GB" /></Resources>
  <Applications>
    <Application Id="SnowStudy" Executable="Snow Study.exe" EntryPoint="Windows.FullTrustApplication">
      <uap:VisualElements DisplayName="${STORE.title}" Description="Turns your notes into flashcards, exam questions and revision notes, with an AI you already have." BackgroundColor="#000000" Square150x150Logo="images\\Square150x150Logo.png" Square44x44Logo="images\\Square44x44Logo.png" />
    </Application>
  </Applications>
  <Capabilities>
    <Capability Name="internetClient" />
    <rescap:Capability Name="runFullTrust" />
  </Capabilities>
</Package>
`;
}
