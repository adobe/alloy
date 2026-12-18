/*
Copyright 2021 Adobe. All rights reserved.
This file is licensed to you under the Apache License, Version 2.0 (the "License");
you may not use this file except in compliance with the License. You may obtain a copy
of the License at http://www.apache.org/licenses/LICENSE-2.0

Unless required by applicable law or agreed to in writing, software distributed under
the License is distributed on an "AS IS" BASIS, WITHOUT WARRANTIES OR REPRESENTATIONS
OF ANY KIND, either express or implied. See the License for the specific language
governing permissions and limitations under the License.
*/

import { useEffect, useEffectEvent } from "react";
import { setFieldBlurred, useFormContext } from "../forms/formContext";
import { useFieldValue } from "../utils/useFieldValue";
import { style } from "@react-spectrum/s2/style" with { type: "macro" };
import {
  all,
  isEmpty,
  parentOf,
  required,
  rule,
  shape,
  when,
} from "../forms/validation";
import { ActionButton, Checkbox, Radio } from "@react-spectrum/s2";
import PropTypes from "prop-types";
import SectionHeader from "../components/sectionHeader";
import InfoMessage from "../components/infoMessage";
import CodeField from "../components/codeField";
import FormCheckbox from "../forms/fields/Checkbox";
import FormCheckboxGroup from "../forms/fields/CheckboxGroup";
import FormRadioGroup from "../forms/fields/RadioGroup";
import FormTextField from "../forms/fields/TextField";
import FieldSubset from "../components/fieldSubset";
import RestoreDefaultValueButton from "../components/restoreDefaultValueButton";
import copyPropertiesIfValueDifferentThanDefault from "./utils/copyPropertiesIfValueDifferentThanDefault";

const EVENT_GROUPING_LABEL_STYLE = style({ font: "body-sm" });
import copyPropertiesWithDefaultFallback from "./utils/copyPropertiesWithDefaultFallback";
import FormElementContainer from "../components/formElementContainer";
import FieldDescriptionAndError from "../components/fieldDescriptionAndError";
import BetaBadge from "../components/betaBadge";

const CONTEXT_GRANULARITY = {
  ALL: "all",
  SPECIFIC: "specific",
};

const EVENT_GROUPING = {
  NONE: "none",
  SESSION_STORAGE: "sessionStorage",
  MEMORY: "memory",
};

const LINK_CALLBACK = {
  ON_BEFORE_LINK_CLICK_SEND: "onBeforeLinkClickSend",
  FILTER_CLICK_DETAILS: "filterClickDetails",
};

const FILTER_CLICK_DETAILS_PLACEHOLDER =
  "// Use this custom code block to adjust or filter click data. You can use the following variables:\n// content.clickedElement: The DOM element that was clicked\n// content.pageName: The page name when the click happened\n// content.linkName: The name of the clicked link\n// content.linkRegion: The region of the clicked link\n// content.linkType: The type of link (typically exit, download, or other)\n// content.linkUrl: The destination URL of the clicked link\n// Return false to omit link data.";
const ON_BEFORE_EVENT_SEND_PLACEHOLDER =
  '// Modify content.xdm or content.data as necessary. There is no need to wrap the\n// code in a function or return a value. For example:\n// content.xdm.web.webPageDetails.name = "Checkout";';
const ON_BEFORE_LINK_CLICK_SEND_PLACEHOLDER =
  "// Use this custom code block to adjust or filter the payload sent to Adobe. You can use the following variables:\n// content.clickedElement: The DOM element that was clicked\n// content.xdm: The XDM payload for the event\n// content.data: The data object payload for the event\n// Return false to abort sending data.";

const contextOptions = [
  {
    label: "Web (information about the current page)",
    value: "web",
    testId: "contextWebField",
    default: true,
  },
  {
    label: "Device (information about the user's device)",
    value: "device",
    testId: "contextDeviceField",
    default: true,
  },
  {
    label: "Environment (information about the user's browser)",
    value: "environment",
    testId: "contextEnvironmentField",
    default: true,
  },
  {
    label: "Place context (information about the user's location)",
    value: "placeContext",
    testId: "contextPlaceContextField",
    default: true,
  },
  {
    label: "High entropy user-agent hints",
    value: "highEntropyUserAgentHints",
    testId: "contextHighEntropyUserAgentHintsField",
    description:
      "Provides more detailed information about the client device, such as platform version, architecture, model, bitness (64 bit or 32 bit platforms), or full operating system version",
    default: false,
  },
  {
    label: "Send referrer to Adobe Analytics only once per page view",
    value: "oneTimeAnalyticsReferrer",
    testId: "contextOneTimeAnalyticsReferrerField",
    description:
      "Enable this setting to prevent duplicate referrer data from being sent to Adobe Analytics.",
    default: false,
  },
  {
    label: "Use server-side timestamp",
    value: "serverSideTimestamp",
    testId: "contextServerSideTimestampField",
    description:
      "Edge Network sets the event time instead of the visitor's device clock. Use this when device clocks are unreliable. Timestamps you set yourself are still sent, and media events after a session starts keep the device time.",
    default: false,
  },
];

const clickCollectionIsEnabled = (instanceValues) => {
  return (
    instanceValues.clickCollection.internalLinkEnabled ||
    instanceValues.clickCollection.externalLinkEnabled ||
    instanceValues.clickCollection.downloadLinkEnabled
  );
};

export const bridge = {
  getInstanceDefaults: () => {
    const defaults = {
      onBeforeEventSend: "",
      onBeforeLinkClickSend: "",
      clickCollectionEnabled: true,
      clickCollection: {
        internalLinkEnabled: true,
        externalLinkEnabled: true,
        downloadLinkEnabled: true,
        sessionStorageEnabled: false,
        eventGroupingEnabled: false,
        filterClickDetails: "",
      },
      downloadLinkQualifier:
        "\\.(exe|zip|wav|mp3|mov|mpg|avi|wmv|pdf|doc|docx|xls|xlsx|ppt|pptx)$",
      contextGranularity: CONTEXT_GRANULARITY.ALL,
      context: contextOptions
        .filter((option) => option.default)
        .map((option) => option.value),
      eventGrouping: EVENT_GROUPING.NONE,
    };
    return defaults;
  },
  getInitialInstanceValues: ({ instanceSettings }) => {
    const instanceValues = {};

    const propertyKeysToCopy = [
      "onBeforeEventSend",
      "onBeforeLinkClickSend",
      "clickCollectionEnabled",
      "clickCollection",
      "downloadLinkQualifier",
      "context",
    ];

    copyPropertiesWithDefaultFallback({
      toObj: instanceValues,
      fromObj: instanceSettings,
      defaultsObj: bridge.getInstanceDefaults(),
      keys: propertyKeysToCopy,
    });

    if (instanceSettings.clickCollectionEnabled === false) {
      instanceValues.clickCollection.internalLinkEnabled = false;
      instanceValues.clickCollection.externalLinkEnabled = false;
      instanceValues.clickCollection.downloadLinkEnabled = false;
    }

    instanceValues.contextGranularity = instanceSettings.context
      ? CONTEXT_GRANULARITY.SPECIFIC
      : CONTEXT_GRANULARITY.ALL;

    if (
      instanceValues.clickCollection.eventGroupingEnabled &&
      instanceValues.clickCollection.sessionStorageEnabled
    ) {
      instanceValues.eventGrouping = EVENT_GROUPING.SESSION_STORAGE;
    } else if (instanceValues.clickCollection.eventGroupingEnabled) {
      instanceValues.eventGrouping = EVENT_GROUPING.MEMORY;
    } else {
      instanceValues.eventGrouping = EVENT_GROUPING.NONE;
    }
    if (instanceValues.onBeforeLinkClickSend) {
      instanceValues.onBeforeLinkClickSendInitiallySpecified = true;
      instanceValues.linkCallbackType = "onBeforeLinkClickSend";
    } else {
      instanceValues.linkCallbackType = "filterClickDetails";
    }

    return instanceValues;
  },
  getInstanceSettings: ({ instanceValues, components }) => {
    const instanceSettings = {};
    const propertyKeysToCopy = ["onBeforeEventSend", "onBeforeLinkClickSend"];
    if (components.activityCollector) {
      propertyKeysToCopy.push("clickCollectionEnabled");
      if (clickCollectionIsEnabled(instanceValues)) {
        instanceValues.clickCollectionEnabled = true;
        if (instanceValues.clickCollection.downloadLinkEnabled) {
          propertyKeysToCopy.push("downloadLinkQualifier");
        }
        propertyKeysToCopy.push("clickCollection");
        instanceValues.clickCollection.eventGroupingEnabled = false;
        instanceValues.clickCollection.sessionStorageEnabled = false;
        if (instanceValues.clickCollection.internalLinkEnabled) {
          if (instanceValues.eventGrouping === EVENT_GROUPING.SESSION_STORAGE) {
            instanceValues.clickCollection.eventGroupingEnabled = true;
            instanceValues.clickCollection.sessionStorageEnabled = true;
          } else if (instanceValues.eventGrouping === EVENT_GROUPING.MEMORY) {
            instanceValues.clickCollection.eventGroupingEnabled = true;
          }
        }
      } else {
        instanceValues.clickCollectionEnabled = false;
      }
    }
    copyPropertiesIfValueDifferentThanDefault({
      toObj: instanceSettings,
      fromObj: instanceValues,
      defaultsObj: bridge.getInstanceDefaults(),
      keys: propertyKeysToCopy,
    });

    if (instanceValues.contextGranularity === CONTEXT_GRANULARITY.SPECIFIC) {
      instanceSettings.context = instanceValues.context;
    }

    // only allow one link callback to be specified at a time
    if (
      instanceValues.linkCallbackType ===
      LINK_CALLBACK.ON_BEFORE_LINK_CLICK_SEND
    ) {
      delete instanceSettings.clickCollection?.filterClickDetails;
    } else {
      delete instanceSettings.onBeforeLinkClickSend;
    }

    return instanceSettings;
  },
  instanceValidationSchema: shape({
    downloadLinkQualifier: when(
      (value, ctx) =>
        ctx.root.components?.activityCollector === true &&
        parentOf(ctx).clickCollection?.downloadLinkEnabled === true,
      all(
        required("Please provide a regular expression."),
        rule((value) => {
          try {
            return RegExp(value) !== null;
          } catch {
            return false;
          }
        }, "Please provide a valid regular expression."),
      ),
    ),
    onBeforeLinkClickSend: rule((value, ctx) => {
      const { eventGrouping, linkCallbackType } = parentOf(ctx);
      return (
        isEmpty(value) ||
        eventGrouping === EVENT_GROUPING.NONE ||
        linkCallbackType !== LINK_CALLBACK.ON_BEFORE_LINK_CLICK_SEND
      );
    }, "Event grouping cannot be used when the onBeforeLinkClickSend callback is specified. Use filterClickDetails instead or turn off event grouping."),
  }),
};

const DataCollectionSection = ({ instanceFieldName }) => {
  const form = useFormContext();
  const instanceValues = {
    clickCollection: useFieldValue(`${instanceFieldName}.clickCollection`),
    onBeforeLinkClickSendInitiallySpecified: useFieldValue(
      `${instanceFieldName}.onBeforeLinkClickSendInitiallySpecified`,
    ),
    linkCallbackType: useFieldValue(`${instanceFieldName}.linkCallbackType`),
    contextGranularity: useFieldValue(
      `${instanceFieldName}.contextGranularity`,
    ),
  };
  const instanceDefaults = bridge.getInstanceDefaults();
  const activityCollectorEnabled = useFieldValue(
    "components.activityCollector",
  );
  // Always mark the onBeforeLinkClickSend field to be touched so it will show errors immediately when
  // event grouping is used.
  const markFieldBlurred = useEffectEvent(() => {
    setFieldBlurred(form, `${instanceFieldName}.onBeforeLinkClickSend`);
  });
  useEffect(() => {
    markFieldBlurred();
  }, []);

  return (
    <>
      <SectionHeader learnMoreUrl="https://adobe.ly/2CYnq65">
        Data Collection
      </SectionHeader>
      <FormElementContainer>
        <CodeField
          data-test-id="onBeforeEventSendEditButton"
          label="On before event send callback"
          buttonLabelSuffix="on before event send callback code"
          name={`${instanceFieldName}.onBeforeEventSend`}
          description='Callback function for modifying data before each event is sent to the server. A variable named "content" will be available for use within your custom code. Modify "content.xdm" as needed to transform data before it is sent to the server.'
          language="javascript"
          placeholder={ON_BEFORE_EVENT_SEND_PLACEHOLDER}
        />
        {activityCollectorEnabled ? (
          <FormElementContainer>
            <FormCheckbox
              data-test-id="internalLinkEnabledField"
              name={`${instanceFieldName}.clickCollection.internalLinkEnabled`}
              description="Collect data associated with clicks on links within the current domain."
              width="size-5000"
            >
              Collect internal link clicks
            </FormCheckbox>
            {instanceValues.clickCollection.internalLinkEnabled && (
              <FieldSubset>
                <FormRadioGroup
                  label="Event grouping options:"
                  name={`${instanceFieldName}.eventGrouping`}
                >
                  <Radio
                    data-test-id="eventGroupingNoneField"
                    value={EVENT_GROUPING.NONE}
                    styles={style({
                      width: 400,
                    })}
                  >
                    No event grouping: Internal link click events are sent
                    immediately.
                  </Radio>
                  <Radio
                    data-test-id="eventGroupingSessionStorageField"
                    value={EVENT_GROUPING.SESSION_STORAGE}
                    styles={style({
                      width: 400,
                    })}
                  >
                    <span className={EVENT_GROUPING_LABEL_STYLE}>
                      Event grouping using session storage: Keep internal link
                      click data in session storage until the next page view
                      event (Recommended). <BetaBadge />
                    </span>
                  </Radio>
                  <Radio
                    data-test-id="eventGroupingMemoryField"
                    value={EVENT_GROUPING.MEMORY}
                    styles={style({
                      width: 400,
                    })}
                  >
                    <span className={EVENT_GROUPING_LABEL_STYLE}>
                      Event grouping using local object: Keep internal link
                      click data in a local object until the next page view
                      event. Applicable for single-page applications.{" "}
                      <BetaBadge />
                    </span>
                  </Radio>
                </FormRadioGroup>
              </FieldSubset>
            )}
            <FormCheckbox
              data-test-id="externalLinkEnabledField"
              name={`${instanceFieldName}.clickCollection.externalLinkEnabled`}
              description="Collect data associated with clicks on links to external domains."
              width="size-5000"
            >
              Collect external link clicks
            </FormCheckbox>
            <FormCheckbox
              data-test-id="downloadLinkEnabledField"
              name={`${instanceFieldName}.clickCollection.downloadLinkEnabled`}
              description="Collect data assocated with clicks on links that qualify as download links."
              width="size-5000"
            >
              Collect download link clicks
            </FormCheckbox>
            {instanceValues.clickCollection.downloadLinkEnabled && (
              <FieldSubset>
                <div
                  className={style({
                    display: "flex",
                    gap: 8,
                  })}
                >
                  <FormTextField
                    data-test-id="downloadLinkQualifierField"
                    label="Download link qualifier"
                    name={`${instanceFieldName}.downloadLinkQualifier`}
                    description="Regular expression that qualifies a link URL as a download link."
                    width="size-5000"
                    isRequired
                  />
                  <ActionButton
                    data-test-id="downloadLinkQualifierTestButton"
                    onPress={async () => {
                      const currentPattern = form.getFieldValue(
                        `${instanceFieldName}.downloadLinkQualifier`,
                      );
                      const newPattern =
                        await window.extensionBridge.openRegexTester({
                          pattern: currentPattern,
                        });
                      form.setFieldValue(
                        `${instanceFieldName}.downloadLinkQualifier`,
                        newPattern,
                      );
                    }}
                    styles={style({
                      marginTop: 24,
                    })}
                  >
                    Test regex
                  </ActionButton>
                  <RestoreDefaultValueButton
                    data-test-id="downloadLinkQualifierRestoreButton"
                    name={`${instanceFieldName}.downloadLinkQualifier`}
                    defaultValue={instanceDefaults.downloadLinkQualifier}
                  />
                </div>
              </FieldSubset>
            )}
            {clickCollectionIsEnabled(instanceValues) &&
              instanceValues.onBeforeLinkClickSendInitiallySpecified && (
                <div
                  className={style({
                    display: "flex",
                    gap: 8,
                  })}
                >
                  <FormRadioGroup
                    label="Link callback type"
                    name={`${instanceFieldName}.linkCallbackType`}
                  >
                    <Radio
                      data-test-id="linkCallbackFilterClickDetails"
                      value={LINK_CALLBACK.FILTER_CLICK_DETAILS}
                      styles={style({
                        width: 400,
                      })}
                    >
                      filterClickDetails
                    </Radio>
                    <Radio
                      data-test-id="linkCallbackOnBeforeLinkClickSend"
                      value={LINK_CALLBACK.ON_BEFORE_LINK_CLICK_SEND}
                      styles={style({
                        width: 400,
                      })}
                    >
                      onBeforeLinkClickSend (deprecated)
                    </Radio>
                  </FormRadioGroup>
                </div>
              )}
            {clickCollectionIsEnabled(instanceValues) &&
              instanceValues.linkCallbackType !==
                LINK_CALLBACK.ON_BEFORE_LINK_CLICK_SEND && (
                <div
                  className={style({
                    display: "flex",
                    gap: 8,
                  })}
                >
                  <CodeField
                    data-test-id="filterClickDetailsEditButton"
                    label="Filter click details"
                    buttonLabelSuffix="filter click details callback code"
                    name={`${instanceFieldName}.clickCollection.filterClickDetails`}
                    description="Callback function to evaluate and modify click-related details before collection."
                    language="javascript"
                    placeholder={FILTER_CLICK_DETAILS_PLACEHOLDER}
                  />
                </div>
              )}
            {clickCollectionIsEnabled(instanceValues) &&
              instanceValues.linkCallbackType ===
                LINK_CALLBACK.ON_BEFORE_LINK_CLICK_SEND && (
                <div
                  className={style({
                    display: "flex",
                    gap: 8,
                  })}
                >
                  <CodeField
                    data-test-id="onBeforeLinkClickSendEditButton"
                    label="On before link click send callback (deprecated, use filter click details instead)"
                    buttonLabelSuffix="on before link click event send callback code"
                    name={`${instanceFieldName}.onBeforeLinkClickSend`}
                    description="Callback function to modify the event payload when a link is clicked."
                    language="javascript"
                    placeholder={ON_BEFORE_LINK_CLICK_SEND_PLACEHOLDER}
                  />
                </div>
              )}
          </FormElementContainer>
        ) : (
          <InfoMessage
            title="Activity collector component disabled"
            styles={style({ width: 480 })}
          >
            The activity collector custom build component is disabled. Enable it
            above to configure activity collector settings.
          </InfoMessage>
        )}
        <div>
          <FormRadioGroup
            label="When sending event data, automatically include:"
            name={`${instanceFieldName}.contextGranularity`}
          >
            <Radio
              data-test-id="contextGranularityAllField"
              value={CONTEXT_GRANULARITY.ALL}
            >
              All default context information
            </Radio>
            <Radio
              data-test-id="contextGranularitySpecificField"
              value={CONTEXT_GRANULARITY.SPECIFIC}
            >
              Specific context information
            </Radio>
          </FormRadioGroup>

          {instanceValues.contextGranularity ===
            CONTEXT_GRANULARITY.SPECIFIC && (
            <FieldSubset>
              <FormCheckboxGroup
                aria-label="Context data categories"
                name={`${instanceFieldName}.context`}
              >
                {contextOptions.map((contextOption) => {
                  return (
                    <FieldDescriptionAndError
                      description={contextOption.description}
                      messagePaddingTop="size-0"
                      messagePaddingStart="size-300"
                      key={contextOption.value}
                    >
                      <Checkbox
                        key={contextOption.value}
                        data-test-id={contextOption.testId}
                        value={contextOption.value}
                        styles={style({
                          width: 400,
                        })}
                      >
                        {contextOption.label}
                      </Checkbox>
                    </FieldDescriptionAndError>
                  );
                })}
              </FormCheckboxGroup>
            </FieldSubset>
          )}
        </div>
      </FormElementContainer>
    </>
  );
};

DataCollectionSection.propTypes = {
  instanceFieldName: PropTypes.string.isRequired,
};

export default DataCollectionSection;
