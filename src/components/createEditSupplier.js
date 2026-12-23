import React, { useEffect, useState } from "react";
import axios from "axios";
import { useParams, useNavigate } from "react-router-dom";
import { Formik, Form, Field, ErrorMessage } from "formik";
import SubmitButton from "./SubmitButton";
import * as Yup from "yup";
import Layout from "./layout";
import { toast } from "react-toastify";
import { useAppData } from "../context/AppDataContext";
import SupplierImport from "./SupplierImport";

const BASE_URL = process.env.REACT_APP_API_BASE_URL;

const CreateEditSupplier = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const user_data = JSON.parse(localStorage.getItem("user_detail"));
  const store_supplier = localStorage.getItem("supplier_detail");
  const incomingSupplier = store_supplier && JSON.parse(store_supplier);
  const isEdit = Boolean(id);
  const appData = useAppData();

  const [initialValues, setInitialValues] = useState({
    store_id: "",
    name: "",
    gstin: "",
    contact: "",
    address: "",
    state: "",
    credit_days: "",
    credit_limit: "",
    payment_terms: "",
  });

  const loadSupplierData = () => {
    if (incomingSupplier) {
      setInitialValues({
        store_id: incomingSupplier.store_id,
        name: incomingSupplier.name,
        gstin: incomingSupplier.gstin,
        contact: incomingSupplier.contact,
        address: incomingSupplier.address,
        state: incomingSupplier.state,
        credit_days: incomingSupplier.credit_days ?? "",
        credit_limit: incomingSupplier.credit_limit ?? "",
        payment_terms: incomingSupplier.payment_terms ?? "",
      });
    }
  };

  useEffect(() => {
    loadSupplierData();
  }, []);

  const validationSchema = Yup.object({
    name: Yup.string()
      .required("Name is required")
      .min(3, "Name must be at least 3 characters")
      .max(30, "Name cannot exceed 30 characters")
      .matches(
        /^[A-Za-z0-9\s.&'-]+$/,
        "Name can only contain letters, numbers, spaces, &, ., ' and -"
      ),

    gstin: Yup.string()
      .required("GSTIN is required")
      .length(15, "GSTIN must be exactly 15 characters")
      .matches(
        /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/,
        "Invalid GSTIN format (e.g., 22AAAAA0000A1Z5)",
      ),

    contact: Yup.string()
      .required("Contact number is required")
      .matches(/^[0-9]{10}$/, "Contact number must be exactly 10 digits"),

    address: Yup.string()
      .required("Address is required")
      .max(255, "Address cannot exceed 255 characters"),

    state: Yup.string().required("State is required"),

    credit_days: Yup.number()
      .transform((v, orig) => (orig === "" || orig === null ? null : v))
      .nullable()
      .integer("Credit days must be a whole number")
      .min(0, "Cannot be negative")
      .max(365, "Maximum 365 days"),

    credit_limit: Yup.number()
      .transform((v, orig) => (orig === "" || orig === null ? null : v))
      .nullable()
      .min(0, "Cannot be negative"),

    payment_terms: Yup.string().nullable().max(255, "Maximum 255 characters"),
  });

  const handleSubmit = async (values) => {
    try {
      let url = "";
      let method = "";

      if (isEdit) {
        url = `${BASE_URL}/api/suppliers/${id}`;
        method = "put";
      } else {
        url = `${BASE_URL}/api/suppliers`;
        method = "post";
      }

      await axios({
        method,
        url,
        data: values,
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${user_data.token}`,
        },
      });

      appData?.invalidate("suppliers");
      await appData?.loadSuppliers();

      toast.success(isEdit ? "Suppliers Updated!" : "Suppliers Created!");

      navigate("/suppliers");
    } catch (error) {
      console.error("Error saving supplier:", error);

      toast.error(error.response?.data?.message || "Failed to save supplier");
    }
  };

  return (
    <Layout>
      <div className="main-content-inner">
        <div className="main-content-wrap">
          <h3 className="mb-20">
            {isEdit ? "Edit Supplier" : "Create Supplier"}
          </h3>
          {!isEdit && (
            <SupplierImport
              onImported={async () => {
                appData?.invalidate("suppliers");
                await appData?.loadSuppliers();
              }}
            />
          )}
          <div className="wg-box wg-content">
            <Formik
              enableReinitialize
              initialValues={initialValues}
              validationSchema={validationSchema}
              onSubmit={handleSubmit}
            >
              {() => (
                <Form className="wg-form">
                  <div className="row mb-12">
                    <fieldset className="col-md-3">
                      <div className="body-title">Name *</div>
                      <div className="body-content">
                        <Field name="name">
                          {({ field, form }) => (
                            <input
                              {...field}
                              type="text"
                              maxLength={30}
                              placeholder="Enter Supplier name"
                              className="mb-5"
                              onChange={(e) => {
                                const value = e.target.value.replace(/[^a-zA-Z0-9\s]/g, "");
                                form.setFieldValue("name", value);
                              }}
                            />
                          )}
                        </Field>

                        <ErrorMessage
                          name="name"
                          className="error-text"
                          component="div"
                        />
                      </div>
                    </fieldset>
                    <fieldset className="col-md-3">
                      <div className="body-title">GstIn *</div>
                      <div className="body-content">
                        <Field name="gstin">
                          {({ field, form }) => (
                            <input
                              {...field}
                              type="text"
                              name="gstin"
                              className="mb-5"
                              placeholder="Enter GST no."
                              maxLength={15}
                              onChange={(e) => {
                                const value = e.target.value.replace(/[^a-zA-Z0-9\s]/g, "");
                                form.setFieldValue("gstin", value);
                              }}
                            />
                          )}
                        </Field>
                        <ErrorMessage
                          name="gstin"
                          className="error-text"
                          component="div"
                        />
                      </div>

                    </fieldset>
                    <fieldset className="col-md-2">
                      <div className="body-title">Contact *</div>
                      <div className="body-content mb-15">
                        <Field
                          type="text"
                          name="contact"
                          maxLength={10}
                          className="mb-5"
                          placeholder="Enter mobile no."
                          onInput={(e) => {
                            e.target.value = e.target.value
                              .replace(/[^0-9]/g, "")
                              .slice(0, 10);
                          }}
                        />
                        <ErrorMessage
                          name="contact"
                          className="error-text"
                          component="div"
                        />
                      </div>
                    </fieldset>
                    <fieldset className="col-md-3">
                      <div className="body-title">Address *</div>
                      <div className="body-content">
                        <Field
                          type="text"
                          name="address"
                          className="mb-5"
                          placeholder="Enter address"
                        />
                        <ErrorMessage
                          name="address"
                          className="error-text"
                          component="div"
                        />
                      </div>
                    </fieldset>
                  </div>
                  <div className="row mb-12">
                    <fieldset className="col-md-2 mb-12">
                      <div className="body-title">State *</div>
                      <div className="body-content">
                        <Field as="select" name="state" className="mb-5">
                          <option value="">Select state</option>
                          <option value="Andhra Pradesh">Andhra Pradesh</option>
                          <option value="Arunachal Pradesh">
                            Arunachal Pradesh
                          </option>
                          <option value="Assam">Assam</option>
                          <option value="Bihar">Bihar</option>
                          <option value="Chhattisgarh">Chhattisgarh</option>
                          <option value="Goa">Goa</option>
                          <option value="Gujarat">Gujarat</option>
                          <option value="Haryana">Haryana</option>
                          <option value="Himachal Pradesh">
                            Himachal Pradesh
                          </option>
                          <option value="Jharkhand">Jharkhand</option>
                          <option value="Karnataka">Karnataka</option>
                          <option value="Kerala">Kerala</option>
                          <option value="Madhya Pradesh">Madhya Pradesh</option>
                          <option value="Maharashtra">Maharashtra</option>
                          <option value="Manipur">Manipur</option>
                          <option value="Meghalaya">Meghalaya</option>
                          <option value="Mizoram">Mizoram</option>
                          <option value="Nagaland">Nagaland</option>
                          <option value="Odisha">Odisha</option>
                          <option value="Punjab">Punjab</option>
                          <option value="Rajasthan">Rajasthan</option>
                          <option value="Sikkim">Sikkim</option>
                          <option value="Tamil Nadu">Tamil Nadu</option>
                          <option value="Telangana">Telangana</option>
                          <option value="Tripura">Tripura</option>
                          <option value="Uttar Pradesh">Uttar Pradesh</option>
                          <option value="Uttarakhand">Uttarakhand</option>
                          <option value="West Bengal">West Bengal</option>
                          <option value="Andaman and Nicobar Islands">
                            Andaman and Nicobar Islands
                          </option>
                          <option value="Chandigarh">Chandigarh</option>
                          <option value="Dadra and Nagar Haveli and Daman and Diu">
                            Dadra and Nagar Haveli and Daman and Diu
                          </option>
                          <option value="Delhi">Delhi</option>
                          <option value="Jammu and Kashmir">
                            Jammu and Kashmir
                          </option>
                          <option value="Ladakh">Ladakh</option>
                          <option value="Lakshadweep">Lakshadweep</option>
                          <option value="Puducherry">Puducherry</option>
                        </Field>
                        <ErrorMessage
                          name="state"
                          className="error-text"
                          component="div"
                        />
                      </div>
                    </fieldset>
                  </div>

                  <div className="row mb-12">
                    <fieldset className="col-md-3">
                      <div className="body-title">Credit Period (optional)</div>
                      <div className="body-content">
                        <Field as="select" name="credit_days" className="mb-5">
                          <option value="">Not set</option>
                          <option value="0">Immediate / Cash</option>
                          <option value="7">7 days</option>
                          <option value="15">15 days</option>
                          <option value="30">30 days (1 month)</option>
                          <option value="45">45 days</option>
                          <option value="60">60 days (2 months)</option>
                          <option value="90">90 days (3 months)</option>
                        </Field>
                        <ErrorMessage name="credit_days" className="error-text" component="div" />
                      </div>
                    </fieldset>
                    <fieldset className="col-md-3">
                      <div className="body-title">Credit Limit (Rs., optional)</div>
                      <div className="body-content">
                        <Field type="number" min="0" name="credit_limit" className="mb-5" placeholder="Maximum credit allowed (optional)" />
                        <ErrorMessage name="credit_limit" className="error-text" component="div" />
                      </div>
                    </fieldset>
                    <fieldset className="col-md-4">
                      <div className="body-title">Payment Terms Note (optional)</div>
                      <div className="body-content">
                        <Field type="text" name="payment_terms" maxLength={255} className="mb-5" placeholder="e.g. 2% discount if paid within 10 days" />
                        <ErrorMessage name="payment_terms" className="error-text" component="div" />
                      </div>
                    </fieldset>
                  </div>

                  <div className="flex col">
                    <SubmitButton className="tf-button w208">
                      {isEdit ? "Update Supplier" : "Create Supplier"}
                    </SubmitButton>
                    <button type="button" className="ml-5 tf-button style-1">
                      <a
                        href="/suppliers"
                        style={{ color: "inherit", textDecoration: "none" }}
                      >
                        {" "}
                        Cancel
                      </a>
                    </button>
                  </div>
                </Form>
              )}
            </Formik>
          </div>
        </div>
      </div>
    </Layout>
  );
};

export default CreateEditSupplier;