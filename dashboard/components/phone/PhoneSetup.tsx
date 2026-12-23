import { Notice } from "@/components/ui/Notice";
import { UiConstant } from "@/lib/ui/constant";

export function PhoneSetup({ micDenied, onTurnOn }: { micDenied: boolean; onTurnOn: () => void }) {
  return (
    <>
      <p className="text-sm text-ink-soft">Your hospital may call you here. Turn on ringing so you hear it, and allow your microphone so you can talk.</p>
      <button type="button" onClick={onTurnOn} className={`${UiConstant.BUTTON} w-full py-4`}>
        Turn on ringing
      </button>
      {micDenied && <Notice kind="error">Asha needs your microphone to talk. Allow it in your browser, then press the button again.</Notice>}
    </>
  );
}
