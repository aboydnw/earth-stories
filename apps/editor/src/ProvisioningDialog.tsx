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
        Earth Stories will download pinned tools when you continue. They are not
        available offline until this installation finishes.
      </p>
      <p>
        Closing this panel leaves preparation awaiting your approval.{" "}
        {props.returnHint ??
          "Use Add layer or Choose data in the chapter to review it later."}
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
