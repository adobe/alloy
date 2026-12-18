/*
Copyright 2019 Adobe. All rights reserved.
This file is licensed to you under the Apache License, Version 2.0 (the "License");
you may not use this file except in compliance with the License. You may obtain a copy
of the License at http://www.apache.org/licenses/LICENSE-2.0

Unless required by applicable law or agreed to in writing, software distributed under
the License is distributed on an "AS IS" BASIS, WITHOUT WARRANTIES OR REPRESENTATIONS
OF ANY KIND, either express or implied. See the License for the specific language
governing permissions and limitations under the License.
*/

import { useEffect, useEffectEvent, useRef, useState } from "react";
import PropTypes from "prop-types";

import { useForm } from "@tanstack/react-form";
import { ProgressCircle } from "@react-spectrum/s2";
import useExtensionBridge from "../utils/useExtensionBridge";
import useReportAsyncError from "../utils/useReportAsyncError";
import FillParentAndCenterChildren from "./fillParentAndCenterChildren";
import {
  formContext,
  getFieldValidatorErrors,
  submitForm,
  validateOnChangeBlurAndSubmit,
} from "../forms/formContext";
import {
  flattenErrors,
  getErrors as getSchemaErrors,
} from "../forms/validation";

// Holds what the view registers through `registerImperativeFormApi`. It is
// mutated outside of render, so it lives in a closure rather than in React state.
const createViewRegistration = () => {
  let registration;
  return {
    get: () => registration,
    register: (api) => {
      registration = registration || {};
      registration.getSettings = api.getSettings;
      registration.validateFormState = api.validateFormState;
      registration.validationSchema = api.validationSchema;
      registration.getValidationSchema = api.getValidationSchema;
      registration.validateNonFormState = api.validateNonFormState;
    },
    setValidationSchema: (schema) => {
      if (registration) {
        registration.validationSchema = schema;
      }
    },
  };
};

const ExtensionView = ({
  render,
  getInitialValues,
  getSettings,
  validateFormState,
  validationSchema,
  getValidationSchema,
  validateNonFormState,
}) => {
  const reportAsyncError = useReportAsyncError();
  const [initInfo, setInitInfo] = useState();
  const [canRenderView, setCanRenderView] = useState(false);
  const [viewRegistration] = useState(createViewRegistration);
  const getInitialValuesPromiseRef = useRef();
  const hasValuesRef = useRef(false);

  const resolveValidationSchema = () => {
    const { getValidationSchema: getSchema, validationSchema: schema } =
      viewRegistration.get() ?? {};

    if (schema) {
      return schema;
    }
    if (getSchema && initInfo) {
      try {
        const newSchema = getSchema({ initInfo });
        viewRegistration.setValidationSchema(newSchema);
        return newSchema;
      } catch (e) {
        reportAsyncError(e);
      }
    }
    return undefined;
  };

  const getErrors = (values) => {
    try {
      const schema = resolveValidationSchema();
      return {
        ...getFieldValidatorErrors(form, values),
        ...(schema ? getSchemaErrors(schema, values) : {}),
        ...flattenErrors(
          viewRegistration.get()?.validateFormState?.({ values }),
        ),
      };
    } catch {
      reportAsyncError(
        new Error("An error occurred while validating the view."),
      );
      return {};
    }
  };

  const form = useForm({
    validationLogic: validateOnChangeBlurAndSubmit,
    validators: {
      onDynamic: ({ value }) => {
        const errors = getErrors(value);
        return Object.keys(errors).length > 0
          ? { form: errors, fields: {} }
          : undefined;
      },
    },
  });

  const myValidateFormState = async () => {
    // The view hasn't yet initialized the form with initial values.
    if (!hasValuesRef.current) {
      return false;
    }

    await submitForm(form);

    // Setting context to the values so you can use "$..." in when conditions
    return Object.keys(getErrors(form.state.values)).length === 0;
  };

  const myValidateNonFormState = async () => {
    if (!viewRegistration.get()) {
      // If the view hasn't registered yet, we don't want to consider
      // it valid.
      return false;
    }

    if (!viewRegistration.get().validateNonFormState) {
      return true;
    }

    return viewRegistration.get().validateNonFormState();
  };

  useExtensionBridge({
    init({ initInfo: _initInfo }) {
      setCanRenderView(false);
      setInitInfo(_initInfo);
    },
    async getSettings() {
      if (!viewRegistration.get() || !hasValuesRef.current) {
        return {};
      }

      try {
        return await viewRegistration.get().getSettings({
          initInfo,
          values: form.state.values,
        });
      } catch (e) {
        // This will update the UI to show that an error has occurred.
        reportAsyncError(e);
        // Throwing the error will let Launch know not to save the settings.
        throw e;
      }
    },
    async validate() {
      if (getInitialValuesPromiseRef.current) {
        await getInitialValuesPromiseRef.current;
      }
      const results = await Promise.all([
        myValidateFormState(),
        myValidateNonFormState(),
      ]);
      return results.every((result) => result);
    },
  });

  const registerImperativeFormApi = viewRegistration.register;

  const registerApi = useEffectEvent(() => {
    if (getSettings) {
      registerImperativeFormApi({
        getSettings,
        validateFormState,
        validationSchema,
        getValidationSchema,
        validateNonFormState,
      });
    }
  });
  useEffect(() => {
    registerApi();
  }, []);
  const loadInitialValues = useEffectEvent(() => {
    if (getInitialValues) {
      const getData = async () => {
        if (initInfo) {
          try {
            const getInitialValuesPromise = getInitialValues({ initInfo });
            getInitialValuesPromiseRef.current = getInitialValuesPromise;
            form.reset(await getInitialValuesPromise);
            // Form parts such as requiredComponent decide which settings to
            // save while building the schema, so build it before any read.
            resolveValidationSchema();
            hasValuesRef.current = true;
            setCanRenderView(true);
            window.loaded = true;
          } catch (e) {
            reportAsyncError(e);
          }
        }
      };

      getData();
    }
  });
  useEffect(() => {
    loadInitialValues();
  }, [initInfo]);

  useEffect(() => {
    if (canRenderView) {
      window.dispatchEvent(new Event("extension-reactor-alloy:rendered"));
    }
  }, [canRenderView]);

  // Show the spinner until getInitialValues is done
  if (!canRenderView) {
    return (
      <FillParentAndCenterChildren>
        <ProgressCircle size="L" aria-label="Loading..." isIndeterminate />
      </FillParentAndCenterChildren>
    );
  }

  return (
    <div>
      <formContext.Provider value={form}>
        {render({
          initInfo,
          form,
          registerImperativeFormApi,
        })}
      </formContext.Provider>
    </div>
  );
};

ExtensionView.propTypes = {
  render: PropTypes.func,
  getInitialValues: PropTypes.func,
  getSettings: PropTypes.func,
  validateFormState: PropTypes.func,
  validationSchema: PropTypes.object,
  getValidationSchema: PropTypes.func,
  validateNonFormState: PropTypes.func,
};

export default ExtensionView;
