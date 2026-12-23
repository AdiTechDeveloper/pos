import React, { useEffect, useState } from "react";
import axios from "axios";
import { useParams, useLocation, useNavigate } from "react-router-dom";
import { Formik, Form, Field, ErrorMessage } from "formik";
import SubmitButton from "./SubmitButton";
import * as Yup from "yup";
import Layout from "./layout";
import { toast } from "react-toastify";
import { useAppData } from "../context/AppDataContext";

const CreateEditBranch = () => {
  const appData = useAppData();
  const BASE_URL = process.env.REACT_APP_API_BASE_URL;
  const { id } = useParams();
  const navigate = useNavigate();

  const user_data = JSON.parse(localStorage.getItem("user_detail"));
  const store_branch = localStorage.getItem("branch_detail");

  const incomingBranch = store_branch && JSON.parse(store_branch);
  const isEdit = Boolean(id);

  const [initialValues, setInitialValues] = useState({
    name: "",
    address: "",
    phone: "",
    state: "",
  });

  const loadBranchData = () => {
    if (incomingBranch) {
      setInitialValues({
        name: incomingBranch.name,
        address: incomingBranch.address,
        phone: incomingBranch.phone,
        state: incomingBranch.state,
      });
    }
  };

  useEffect(() => {
    loadBranchData();
  }, []);

  const validationSchema = Yup.object({
    name: Yup.string()
      .trim()
      .required("Branch name is required")
      .min(3, "Branch name must be at least 3 characters")
      .max(30, "Branch name cannot exceed 30 characters")
      .matches(
        /^[A-Za-z0-9\s.&'-]+$/,
        "Branch name can only contain letters, numbers, spaces, &, ., ' and -"
      ),

    address: Yup.string()
      .required("Address is required")
      .max(255, "Address cannot exceed 255 characters")
      .matches(
        /^[A-Za-z0-9\s,./#'()&-]+$/,
        "Address not  contains invalid characters"
      )
      .test(
        "not-empty",
        "Address cannot contain only spaces",
        (value) => !!value && value.trim().length > 0
      ),

    state: Yup.string().required("State is required"),

    phone: Yup.string()
      .required("phone number is required")
      .matches(/^[0-9]{10}$/, "phone number must be exactly 10 digits"),
  });



  const handleSubmit = async (values) => {
    try {
      let url = "";
      let method = "";

      if (isEdit) {
        url = `${BASE_URL}/api/branches/${id}`;
        method = "put";
      } else {
        // CREATE PRODUCT
        url = `${BASE_URL}/api/branches`;
        method = "post";
      }

      const response = await axios({
        method,
        url,
        data: values,
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${user_data.token}`,
        },
      });
      appData?.invalidate("branches");
      await appData?.loadBranches();
      toast.success(isEdit ? "Branch Updated!" : "Branch Created!");
      navigate("/branch");
    } catch (error) {
      console.error("Error saving product:", error);
    }
  };

  return (
    <Layout>
      <div className="main-content-inner">
        <div className="main-content-wrap">
          <h3 className="mb-8">{isEdit ? "Edit Branch" : "Create Branch"}</h3>

          <div className="wg-box">
            <Formik
              enableReinitialize
              initialValues={initialValues}
              validationSchema={validationSchema}
              validateOnChange={true}
              onSubmit={handleSubmit}
            >
              {() => (
                <Form className="wg-form">
                  {/* Name */}
                  <div className="row mb-15">
                    <fieldset className="col-md-3">
                      <div className="body-title">Name *</div>
                      <div className="body-content mb-15">
                        <Field name="name">
                          {({ field, form }) => (
                            <input
                              {...field}
                              type="text"
                              placeholder="Branch Name"
                              maxLength={30}
                              onChange={(e) => {
                                const value = e.target.value.replace(/[^a-zA-Z0-9\s]/g, "");

                                form.setFieldValue("name", value);
                                form.setFieldTouched("name", true, false);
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
                      <div className="body-title">Address *</div>
                      <div className="body-content">
                        <Field name="address">
                          {({ field, form }) => (
                            <input
                              {...field}
                              type="text"
                              placeholder="Enter branch adrress"
                              maxLength={100}
                                onChange={(e) => {
                                const value = e.target.value.replace(/[^a-zA-Z0-9\s]/g, "");

                                form.setFieldValue("address", value);
                                form.setFieldTouched("address", true, false);
                              }}
                            />
                          )}
                        </Field>
                        <ErrorMessage
                          name="address"
                          className="error-text"
                          component="div"
                        />
                      </div>
                    </fieldset>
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

                    <fieldset className="col-md-2">
                      <div className="body-title">Phone *</div>
                      <div className="body-content">
                        <Field
                          type="text"
                          name="phone"
                          className="mb-5"
                          placeholder="Enter branch phone no."
                          maxLength={10}
                          onInput={(e) => {
                            e.target.value = e.target.value.replace(/[^0-9]/g, "").slice(0, 10);
                          }}
                        />
                        <ErrorMessage
                          name="phone"
                          className="error-text"
                          component="div"
                        />
                      </div>
                    </fieldset>
                  </div>


                  <div className="flex col">
                    <SubmitButton className="tf-button w208">
                      {isEdit ? "Update Branch" : "Create Branch"}
                    </SubmitButton>

                    <button type="button" className="ml-5 tf-button style-1">
                      <a href="/branch" style={{ color: "inherit", textDecoration: "none" }}> Cancel</a>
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

export default CreateEditBranch;
