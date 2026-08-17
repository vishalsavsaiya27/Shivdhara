import React, { useEffect, useState } from "react";
import { supabase } from "../supabase";
import { confirmDialog, toastSuccess, toastError } from "../components/Toast";

const AdminContacts = () => {
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [actionLoading, setActionLoading] = useState("");

  useEffect(() => {
    fetchMessages();
  }, []);

  const fetchMessages = async () => {
    try {
      const { data, error } = await supabase
        .from("contact_messages")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) throw error;
      setMessages(data || []);
      setErrorMessage("");
    } catch (err) {
      console.error("Supabase error:", err.message);
      setErrorMessage(err.message || "Unable to load contact messages.");
      setMessages([]);
    } finally {
      setLoading(false);
    }
  };

  const deleteMessage = async (id) => {
    const result = await confirmDialog({
      title: "Delete message",
      text: "This message will be permanently deleted.",
      confirmButtonText: "Delete",
      cancelButtonText: "Cancel",
    });

    if (!result.isConfirmed) return;

    setActionLoading(`delete-${id}`);
    try {
      const { error } = await supabase
        .from("contact_messages")
        .delete()
        .eq("id", id);

      if (error) throw error;
      setMessages((prev) => prev.filter((message) => message.id !== id));
      toastSuccess("Deleted", "Message removed.");
    } catch (err) {
      toastError("Delete failed", err.message || "Unable to delete message.");
    } finally {
      setActionLoading("");
    }
  };

  const printPage = () => {
    window.print();
  };

  const formatDateTime = (value) => {
    if (!value) return "-";

    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return value;

    return date.toLocaleString();
  };

  return (
    <div className="p-10 bg-gray-50 min-h-screen">
      {/* HEADER */}
      <div className="flex justify-between items-center mb-6 print-hidden">
        <h1 className="text-2xl font-bold">Contact Messages</h1>

        <button
          onClick={printPage}
          className="bg-lime-500 text-black px-6 py-2 rounded-full font-semibold"
        >
          Print
        </button>
      </div>

      {loading ? (
        <p>Loading...</p>
      ) : errorMessage ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {errorMessage}
        </div>
      ) : (
        <>
          {/* PRINTABLE AREA */}
          <div
            id="print-area"
            className="overflow-x-auto bg-white shadow rounded-xl"
          >
            {messages.length === 0 ? (
              <div className="p-6 text-gray-500">No contact messages found.</div>
            ) : (
            <table className="w-full border-collapse table-fixed">
              <thead className="bg-gray-100">
                <tr>
                  <th className="p-3 text-left align-top">ID</th>
                  <th className="p-3 text-left align-top">Name</th>
                  <th className="p-3 text-left align-top">Email</th>
                  <th className="p-3 text-left align-top">Phone</th>
                  <th className="p-3 text-left align-top">Subject</th>
                  <th className="p-3 text-left align-top">Message</th>
                  <th className="p-3 text-left align-top">Date</th>
                  <th className="p-3 text-right align-top print-hidden">Actions</th>
                </tr>
              </thead>

              <tbody>
                {messages.map((item) => (
                  <tr key={item.id} className="border-t align-top">
                    <td className="p-3 text-xs text-gray-500 break-all">{item.id || "-"}</td>
                    <td className="p-3 break-words">{item.full_name || item.name || "-"}</td>
                    <td className="p-3 break-all">{item.email || "-"}</td>
                    <td className="p-3 break-words">{item.phone || "-"}</td>
                    <td className="p-3 capitalize break-words">{item.subject || "-"}</td>
                    <td className="p-3 break-words whitespace-pre-wrap">{item.message || "-"}</td>
                    <td className="p-3 text-sm text-gray-500 whitespace-nowrap">
                      {formatDateTime(item.created_at)}
                    </td>
                    <td className="p-3 text-right print-hidden">
                      <button
                        onClick={() => deleteMessage(item.id)}
                        disabled={actionLoading === `delete-${item.id}`}
                        className="text-red-600 hover:underline disabled:opacity-50"
                      >
                        {actionLoading === `delete-${item.id}` ? "Deleting..." : "Delete"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            )}
          </div>
        </>
      )}
    </div>
  );
};

export default AdminContacts;
