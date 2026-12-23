import React from "react";
import { useFormikContext } from "formik";

/**
 * Formik form ka Save / Create button.
 * Save chalte waqt button band rehta hai aur "Saving..." dikhata hai, taaki double click se
 * do record (do bill, do product) na ban jaayein. Formik ke andar hi use karo:
 *
 *   <SubmitButton className="tf-button w208">{isEdit ? "Update" : "Create"}</SubmitButton>
 *
 * Note: onSubmit async hona chahiye (promise return kare), tabhi save khatam hone par button
 * apne aap wapas chalu hota hai.
 */
const SubmitButton = ({ children, busyText = "Saving...", disabled = false, style, ...rest }) => {
  const { isSubmitting } = useFormikContext();
  const off = isSubmitting || disabled;

  return (
    <button
      type="submit"
      {...rest}
      disabled={off}
      aria-busy={isSubmitting}
      style={off ? { opacity: 0.6, cursor: "not-allowed", ...style } : style}
    >
      {isSubmitting ? busyText : children}
    </button>
  );
};

export default SubmitButton;
