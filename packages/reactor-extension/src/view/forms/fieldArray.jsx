/*
Copyright 2023 Adobe. All rights reserved.
This file is licensed to you under the Apache License, Version 2.0 (the "License");
you may not use this file except in compliance with the License. You may obtain a copy
of the License at http://www.apache.org/licenses/LICENSE-2.0

Unless required by applicable law or agreed to in writing, software distributed under
the License is distributed on an "AS IS" BASIS, WITHOUT WARRANTIES OR REPRESENTATIONS
OF ANY KIND, either express or implied. See the License for the specific language
governing permissions and limitations under the License.
*/

import Delete from "@react-spectrum/s2/icons/Delete";
import { useFieldBlurred, useFieldError, useFormField } from "./formContext";
import { useFieldValue } from "../utils/useFieldValue";
import { Radio, ActionButton, Button, ComboBoxItem } from "@react-spectrum/s2";
import { style } from "@react-spectrum/s2/style" with { type: "macro" };
import PropTypes from "prop-types";
import FormTextField from "./fields/TextField";
import FormRadioGroup from "./fields/RadioGroup";
import DataElementSelector from "../components/dataElementSelector";
import FormKeyedComboBox from "./fields/KeyedComboBox";
import {
  all,
  dataElementRequired,
  isEmpty,
  parentOf,
  rule,
  when,
} from "./validation";

const FORM = "form";
const DATA_ELEMENT = "dataElement";
const ALL = "all";

const StringItem = ({
  namePrefix,
  name,
  index,
  description,
  error,
  touched,
  isLast,
}) => {
  return (
    <DataElementSelector>
      <FormTextField
        data-test-id={`${namePrefix}${name}${index}Field`}
        aria-label={`Item ${index + 1}`}
        name={`${namePrefix}${name}.${index}`}
        width="size-5000"
        description={isLast ? description : undefined}
        error={isLast ? error : undefined}
        invalid={error && touched}
        touched={touched}
      />
    </DataElementSelector>
  );
};
StringItem.propTypes = {
  namePrefix: PropTypes.string,
  name: PropTypes.string,
  index: PropTypes.number,
  description: PropTypes.string,
  error: PropTypes.string,
  touched: PropTypes.bool,
  isLast: PropTypes.bool,
};

const ComboboxItem = ({
  namePrefix,
  name,
  index,
  description,
  error,
  touched,
  isLast,
  items,
}) => {
  return (
    <DataElementSelector>
      <FormKeyedComboBox
        data-test-id={`${namePrefix}${name}${index}Field`}
        aria-label={`Item ${index + 1}`}
        name={`${namePrefix}${name}.${index}`}
        width="size-5000"
        description={isLast ? description : undefined}
        error={isLast ? error : undefined}
        invalid={error && touched}
        touched={touched}
        items={items}
        getKey={(item) => item.value}
        getLabel={(item) => item.label}
        allowsCustomValue
      >
        {(item) => (
          <ComboBoxItem key={item.value} data-test-id={item.value}>
            {item.label}
          </ComboBoxItem>
        )}
      </FormKeyedComboBox>
    </DataElementSelector>
  );
};

ComboboxItem.propTypes = {
  namePrefix: PropTypes.string,
  name: PropTypes.string,
  index: PropTypes.number,
  description: PropTypes.string,
  error: PropTypes.string,
  touched: PropTypes.bool,
  isLast: PropTypes.bool,
  items: PropTypes.array,
};

/** @typedef {import("./form").Form} Form */
/**
 * This creates a form that just supports an array of strings. Any fields not
 * filled in will be removed from the array. Each item in the array can be a
 * data element or the entire array can be a data element.
 * @param {object} options - Options for the field.
 * @param {string} options.name - The form key to use for this field.
 * - `${key}` will be used to store the array of strings.
 * - `${key}InputMethod` will be used to determine whether or not to use a data
 *   element.
 * - `${key}DataElement` will be used to store the data element value.
 * @param {string} options.label - The label to use for the field.
 * @param {string} options.singularLabel - The singular label to use for the add
 * button.
 * @param {string} [options.description] - The description to use for the field.
 * This will appear bellow the last string field.
 * @param {string} [options.dataElementDescription] - The description to use for
 * the data element field. Usually you would use this to describe the type the
 * data element should be.
 * @param {boolean} [options.isRequired] - Whether or not the field is
 * required. When required, the user will need to enter at least one string.
 * @param options.validationSchema - An ArkType validation schema to use for each
 * string in the array.
 * @param options.fieldItems
 * @param {string} [options.allOptionLabel] Label for an option that omits the
 * field from settings. When provided, an omitted field selects this option.
 * @returns {Form} A form field for an array of strings.
 */
export default function fieldArray({
  name,
  isRequired = false,
  label,
  singularLabel,
  description,
  dataElementDescription,
  validationSchema,
  fieldItems,
  allOptionLabel,
}) {
  const inputMethodIs = (inputMethod) => (value, ctx) =>
    parentOf(ctx)[`${name}InputMethod`] === inputMethod;
  const validationShape = {
    [name]: when(
      inputMethodIs(FORM),
      all(
        ...[
          isRequired &&
            rule(
              (items) => items.some(Boolean),
              `Please provide at least one ${singularLabel.toLowerCase()}.`,
            ),
          validationSchema &&
            when(
              (items) => Array.isArray(items),
              when((item) => !isEmpty(item), validationSchema).array(),
            ),
        ].filter(Boolean),
      ),
    ),
    [`${name}DataElement`]: when(
      inputMethodIs(DATA_ELEMENT),
      dataElementRequired,
    ),
  };

  const FieldItem = fieldItems ? ComboboxItem : StringItem;

  const part = {
    getInitialValues({ initInfo }) {
      const { [name]: value = [""] } = initInfo.settings || {};

      const initialValues = {
        [name]: value,
        [`${name}InputMethod`]:
          allOptionLabel && initInfo.settings?.[name] === undefined
            ? ALL
            : FORM,
        [`${name}DataElement`]: "",
      };

      if (typeof value === "string") {
        initialValues[name] = [""];
        initialValues[`${name}InputMethod`] = DATA_ELEMENT;
        initialValues[`${name}DataElement`] = value;
      }
      return initialValues;
    },
    getSettings({ values }) {
      const settings = {};
      if (values[`${name}InputMethod`] === FORM) {
        const filteredValues = values[name].filter((value) => value);
        if (filteredValues.length > 0) {
          settings[name] = filteredValues;
        }
      } else if (values[`${name}InputMethod`] === DATA_ELEMENT) {
        settings[name] = values[`${name}DataElement`];
      }
      return settings;
    },
    validationShape,
    Component: ({ namePrefix = "" }) => {
      const inputMethod = useFieldValue(`${namePrefix}${name}InputMethod`);
      const itemsField = useFormField(`${namePrefix}${name}`);
      const items = itemsField.state.value;
      const itemsTouched = useFieldBlurred(`${namePrefix}${name}`);
      const error = useFieldError(`${namePrefix}${name}`);
      return (
        <>
          <FormRadioGroup
            name={`${namePrefix}${name}InputMethod`}
            orientation="horizontal"
            label={label}
            isRequired={isRequired}
            description={allOptionLabel ? description : undefined}
          >
            <Radio data-test-id={`${namePrefix}${name}FormOption`} value={FORM}>
              Manually enter {label.toLowerCase()}.
            </Radio>
            <Radio
              data-test-id={`${namePrefix}${name}DataElementOption`}
              value={DATA_ELEMENT}
            >
              Provide a data element.
            </Radio>
            {allOptionLabel && (
              <Radio data-test-id={`${namePrefix}${name}AllOption`} value={ALL}>
                {allOptionLabel}
              </Radio>
            )}
          </FormRadioGroup>
          {inputMethod === FORM && (
            <div>
              <div
                className={style({
                  display: "flex",
                  flexDirection: "column",
                  gap: 8,
                  alignItems: "start",
                })}
              >
                {items.map((item, index) => {
                  return (
                    <div
                      key={index}
                      className={style({
                        display: "flex",
                        alignItems: "start",
                      })}
                    >
                      <FieldItem
                        namePrefix={namePrefix}
                        name={name}
                        index={index}
                        description={allOptionLabel ? undefined : description}
                        error={error}
                        touched={itemsTouched}
                        isLast={index === items.length - 1}
                        items={fieldItems}
                      />
                      <ActionButton
                        data-test-id={`${namePrefix}${name}${index}RemoveButton`}
                        isQuiet
                        onPress={() => {
                          const newItems = items.filter((_, i) => i !== index);
                          if (newItems.length === 0) {
                            newItems.push("");
                          }
                          itemsField.handleChange(newItems);
                        }}
                        aria-label={`Remove ${label} ${index + 1}`}
                        styles={style({
                          marginTop: 0,
                        })}
                      >
                        <Delete />
                      </ActionButton>
                    </div>
                  );
                })}
              </div>
              <Button
                variant="secondary"
                fillStyle="outline"
                data-test-id={`${namePrefix}${name}AddButton`}
                onPress={() => itemsField.pushValue("")}
              >
                {`Add ${singularLabel.toLowerCase()}`}
              </Button>
            </div>
          )}
          {inputMethod === DATA_ELEMENT && (
            <DataElementSelector>
              <FormTextField
                data-test-id={`${namePrefix}${name}DataElementField`}
                name={`${namePrefix}${name}DataElement`}
                description={dataElementDescription}
                width="size-5000"
                aria-label={`${label} data element`}
              />
            </DataElementSelector>
          )}
        </>
      );
    },
  };
  part.Component.propTypes = {
    namePrefix: PropTypes.string,
  };
  return part;
}
