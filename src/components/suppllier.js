import React, { useEffect, useState } from "react";
import DataTable from "react-data-table-component";
import { Link, Navigate, useNavigate } from "react-router-dom";
import axios from "axios";
import Layout from "./layout";
import { toast } from "react-toastify";
import { useAppData } from "../context/AppDataContext";
const SupplierBill = () => {
  const BASE_URL = process.env.REACT_APP_API_BASE_URL;
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  // const [supplierBill, setSupplierBill] = useState([]);
  const appData = useAppData();
const supplierBill = appData?.suppliers || [];

  const [filteredData, setFilteredData] = useState(supplierBill);
  const user_data = JSON.parse(localStorage.getItem("user_detail"));

  const handleCreateSupplier = () => {
    localStorage.setItem("supplier_detail", null);
  };

  const handleEdit = (row) => {
    localStorage.setItem("supplier_detail", JSON.stringify(row));
  };
  const handleDeleteConfirm = (id) => {
    if (window.confirm("Are you sure you want to delete this Supplier?")) {
      handleDelete(id);
    }
  };
  // const handleDelete = async (id) => {
  //   const response = await axios.delete(`${BASE_URL}/api/suppliers/${id}`, {
  //     headers: {
  //       accept: "application/json",
  //       Authorization: `Bearer ${user_data.token}`,
  //     },
  //   });
  //   if (response) {
  //     toast.success("Supplier deleted successfully!");
  //     navigate("/suppliers");
  //     fetchSupplierBill();
  //   }
  // };

  const handleDelete = async (id) => {
  try {
    const response = await axios.delete(`${BASE_URL}/api/suppliers/${id}`, {
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${user_data.token}`,
      },
    });

    if (response.status === 200) {
      appData?.invalidate("suppliers");
      await appData?.loadSuppliers();

      toast.success("Supplier deleted successfully!");
      navigate("/suppliers");
    }
  } catch (error) {
    console.error("Error deleting supplier:", error);

    toast.error(
      error.response?.data?.message || "Failed to delete supplier"
    );
  }
};

  const columns = [
    // {
    //   name: "Id",
    //   selector: (row) => row.id,
    //   sortable: true,
    //   width: "100px",
    // },
    {
      name: "Name",
      selector: (row) => row.name,
      sortable: true,
      wrap: true,
      cell: (row) => (
        <Link to={`/suppliers/profile/${row.id}`} style={{ fontWeight: 600 }}>
          {row.name}
        </Link>
      ),
    },
    {
      name: "GstIn",
      selector: (row) => row.gstin,
      sortable: true,
      wrap: true,
    },
    {
      name: "Contact",
      selector: (row) => row.contact,
      sortable: true,
      wrap: true,
    },
    {
      name: "Address",
      selector: (row) => row.address,
      sortable: true,
      wrap: true,
    },
    {
      name: "State",
      selector: (row) => row.state,
      sortable: true,
      wrap: true,
    },
    {
      name: "Credit Days",
      selector: (row) => row.credit_days,
      sortable: true,
      width: "120px",
      format: (row) =>
        row.credit_days === null || row.credit_days === undefined
          ? "-"
          : row.credit_days === 0
            ? "Immediate"
            : `${row.credit_days} days`,
    },
    {
      name: "Total Purchase",
      selector: (row) => Number(row.total_purchase || 0),
      sortable: true,
      right: true,
      format: (row) => `₹${Number(row.total_purchase || 0).toLocaleString("en-IN")}`,
    },
    {
      name: "Outstanding",
      selector: (row) => Number(row.outstanding_due || 0),
      sortable: true,
      right: true,
      cell: (row) => (
        <b style={{ color: Number(row.outstanding_due) > 0 ? "#991b1b" : "#166534" }}>
          ₹{Number(row.outstanding_due || 0).toLocaleString("en-IN")}
        </b>
      ),
    },
    {
      name: "Action",
      cell: (row) => (
        <div className="list-icon-function">
          <div className="item eye">
            <Link title="Profile" to={`/suppliers/profile/${row.id}`}>
              <i className="icon-eye"></i>
            </Link>
          </div>
          <div className="item edit">
            <Link
            title="Edit"
              to={`/suppliers/edit/${row.id}`}
              onClick={() => handleEdit(row)}
            >
              <i className="icon-edit-3"></i>
            </Link>
          </div>
          <div
            className="item trash"
            title="Delete"
            onClick={() => handleDeleteConfirm(row.id)}
          >
            <i className="icon-trash-2"></i>
          </div>
        </div>
      ),
    },
  ];

  // const fetchSupplierBill = async () => {
  //   try {
  //     const response = await axios.get(`${BASE_URL}/api/suppliers`, {
  //       headers: {
  //         Accept: "application/json",
  //         Authorization: `Bearer ${user_data.token}`,
  //       },
  //     });
  //     setSupplierBill(response.data.suppliers);
  //   } catch (error) {
  //     console.error("Error fetching categories:", error);
  //   }
  // };
  // useEffect(() => {
  //   fetchSupplierBill();
  // }, []);

  useEffect(() => {
  appData?.loadSuppliers();
}, []);

  useEffect(() => {
    const searchText = search.toLowerCase();

    const result = supplierBill.filter((item) => {
      return (
        item.store?.name?.toLowerCase().includes(searchText) ||
        item.name?.toLowerCase().includes(searchText) ||
        String(item.gstin || "")
          .toLowerCase()
          .includes(searchText) ||
        String(item.contact || "")
          .toLowerCase()
          .includes(searchText) || // <-- CONTACT SEARCH
        item.address?.toLowerCase().includes(searchText) ||
        item.state?.toLowerCase().includes(searchText) ||
        item.description?.toLowerCase().includes(searchText)
      );
    });

    setFilteredData(result);
  }, [search, supplierBill]);

  return (
    <Layout>
      <div className="main-content-inner">
        <div className="main-content-wrap">
          <div className="flex items-center flex-wrap justify-between gap20 mb-27">
           <div className="flex items-center flex-wrap justify-between gap20 mb-27">
              <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                <span
                  style={{
                    width: "5px",
                    height: "34px",
                    borderRadius: "999px",
                    background: "linear-gradient(180deg, #2f63f6, #1f49dd)",
                    display: "inline-block",
                  }}
                />
                <div>
                  <h3
                    style={{
                      fontSize: "24px",
                      fontWeight: 800,
                      color: "#111827",
                      margin: 0,
                      lineHeight: 1.2,
                    }}
                  >
                   Suppliers
                  </h3>
                  <p
                    style={{
                      fontSize: "13px",
                      color: "#6b7280",
                      margin: "2px 0 0 0",
                    }}
                  >
                    Manage supplier details and purchase relationships
                  </p>
                </div>
              </div>

            </div>
            <ul className="breadcrumbs flex items-center flex-wrap justify-start gap10">
              <li>
                <Link to="/">
                  <div className="text-tiny">Dashboard</div>
                </Link>
              </li>
              <li>
                <i className="icon-chevron-right"></i>
              </li>
              <li>
                <Link to="#">
                  <div className="text-tiny">Supplier Bill</div>
                </Link>
              </li>
              <li>
                <i className="icon-chevron-right"></i>
              </li>
              <li>
                <div className="text-tiny">All Supplier Bill</div>
              </li>
            </ul>
          </div>
          <div className="wg-box mb-50">
            <div className="flex items-center justify-between gap10 flex-wrap mb-3">
              <div className="wg-filter flex-grow">
                <form
                  className="form-search"
                  onSubmit={(e) => e.preventDefault()}
                >
                  <fieldset className="name">
                    <input
                      type="text"
                      placeholder="Search suppliers..."
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      aria-required="true"
                    />
                  </fieldset>
                  <div className="button-submit">
                    <button type="submit">
                      <i className="icon-search"></i>
                    </button>
                  </div>
                </form>
              </div>

              <div style={{ display: "flex", gap: 10 }}>
                <Link className="tf-button style-1 w208" to="/suppliers/compare">
                  Compare Suppliers
                </Link>
                <Link
                  className="tf-button style-1 w208"
                  to="/create-suppliers"
                  onClick={handleCreateSupplier}
                >
                  <i className="icon-plus"></i>Add new
                </Link>
              </div>
            </div>

            <DataTable
              columns={columns}
              data={filteredData}
              pagination
              highlightOnHover
              pointerOnHover
              responsive
              customStyles={{
                headCells: {
                  style: {
                    fontWeight: "bold",
                    fontSize: "14px",
                  },
                },
              }}
            />
            <div className="divider"></div>
          </div>
        </div>
      </div>
    </Layout>
  );
};
export default SupplierBill;