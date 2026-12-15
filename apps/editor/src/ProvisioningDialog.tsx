import { ActionButton } from "@earth-stories/ui";
import type { ConversionJobEvent } from "@earth-stories/story-schema";

type Disclosure = Extract<
  ConversionJobEvent,
  { type: "provisioning-disclosure" }
>;

export function ProvisioningDialog(props: {
  disclosure: Disclosure;
  returnHint?: string;
  onAcknowledge(): void;
  onCancel(): void;
}) {
  const { disclosure } = props;
  return (
    <>
      <p>
        This data capability needs a one-time download. It will be available
        offline after setup.
      </p>
      <p>
        About {Math.ceil(disclosure.estimatedBytes / 1_000_000)} MB of disk
        space. Your data stays on this computer.
      </p>
      <details>
        <summary>Tool details</summary>
        <p>{props.returnHint ?? "You can return to this preparation later."}</p>
        <dl>
          <dt>Installed size estimate</dt>
          <dd>
            {Math.ceil(disclosure.estimatedBytes / 1_000_000)} MB apparent file
            size; actual disk use and download size may differ.
          </dd>
          <dt>Location</dt>
          <dd>{disclosure.destination}</dd>
          <dt>Versions</dt>
          <dd>{disclosure.versions.join(", ")}</dd>
          <dt>Credits</dt>
          <dd>
            {disclosure.credits
              .map((credit) => `${credit.name} (${credit.license})`)
              .join(", ")}
          </dd>
        </dl>
      </details>
      <ActionButton variant="ghost" type="button" onClick={props.onCancel}>
        Cancel preparation
      </ActionButton>
      <ActionButton
        variant="solid"
        type="button"
        onClick={props.onAcknowledge}
        autoFocus
      >
        Install tools and continue
      </ActionButton>
    </>
  );
}
