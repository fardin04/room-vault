import { SettingsTabs } from "./settings-tabs";

export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <h1 className="text-[28px] font-medium leading-8">Settings</h1>
      <SettingsTabs />
      <div className="mt-8 max-w-3xl">{children}</div>
    </>
  );
}
