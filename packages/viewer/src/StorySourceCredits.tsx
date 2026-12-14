import type { PublicationAsset } from "@earth-stories/story-schema";
import { safeHttpUrl } from "./provenance.js";

/** Keep authored attribution accessible once per story, outside chapter visuals. */
export function StorySourceCredits({ assets }: { assets: PublicationAsset[] }) {
  const credited = assets.filter(
    (asset) =>
      asset.attribution ||
      asset.provenance.publisher ||
      safeHttpUrl(asset.provenance.sourceUrl) ||
      asset.provenance.licenseName ||
      safeHttpUrl(asset.provenance.licenseUrl),
  );
  if (!credited.length) return null;
  return (
    <details className="story-source-credits">
      <summary>Sources and credits</summary>
      <ul>
        {credited.map((asset) => {
          const source = safeHttpUrl(asset.provenance.sourceUrl);
          const license = safeHttpUrl(asset.provenance.licenseUrl);
          return (
            <li key={asset.id}>
              <strong>
                {source ? (
                  <a href={source} target="_blank" rel="noreferrer">
                    {asset.label}
                  </a>
                ) : (
                  asset.label
                )}
              </strong>
              {asset.attribution || asset.provenance.publisher ? (
                <span>
                  {" "}
                  — {asset.attribution || asset.provenance.publisher}
                </span>
              ) : null}
              {asset.provenance.licenseName || license ? (
                <span>
                  {" "}
                  ·{" "}
                  {license ? (
                    <a href={license} target="_blank" rel="noreferrer">
                      {asset.provenance.licenseName || "License"}
                    </a>
                  ) : (
                    asset.provenance.licenseName
                  )}
                </span>
              ) : null}
            </li>
          );
        })}
      </ul>
    </details>
  );
}
