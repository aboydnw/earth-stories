import { PanelShell } from "@earth-stories/ui";
import type { ConversionJobEvent } from "@earth-stories/story-schema";

type Disclosure = Extract<
  ConversionJobEvent,
  { type: "provisioning-disclosure" }
>;

export function ProvisioningDialog(props: {
  disclosure: Disclosure;
  embedded?: boolean;
  onAcknowledge(): void;
  onCancel(): void;
}) {
  const { disclosure } = props;
  const content = (
    <>
      <p>
        Earth Stories will download pinned tools when you continue. They are not
        available offline until this installation finishes.
      </p>
      <dl>
        <dt>Estimated apparent installed size</dt>
        <dd>
          {Math.ceil(disclosure.estimatedBytes / 1_000_000)} MB apparent file
          size
        </dd>
        <dt>Location</dt>
        <dd>{disclosure.destination}</dd>
        <dt>Versions</dt>
        <dd>{disclosure.versions.join(", ")}</dd>
        <dt>Tool credits</dt>
        <dd>
          {disclosure.credits
            .map((credit) => `${credit.name} (${credit.license})`)
            .join(", ")}
        </dd>
      </dl>
      <button type="button" onClick={props.onCancel}>
        Cancel
      </button>
      <button type="button" onClick={props.onAcknowledge} autoFocus>
        Install tools and continue
      </button>
    </>
  );
  return props.embedded ? (
    content
  ) : (
    <PanelShell
      open
      title={`Install ${disclosure.capabilityName}?`}
      closeOnInteractOutside={false}
      onOpenChange={(open) => {
        if (!open) props.onCancel();
      }}
    >
      {content}
    </PanelShell>
  );
}
