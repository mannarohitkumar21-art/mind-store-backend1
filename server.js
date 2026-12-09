
const express = require("express");

const app = express();
app.use(express.json());

app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "Mind Store Backend is Running!"
  });
});

app.get("/health", (req, res) => {
  res.json({
    status: "OK",
    service: "Mind Store Backend"
  });
});

// Create Cashfree Payment Order
app.post("/create-order", async (req, res) => {
  try {
    const clientId = process.env.CASHFREE_CLIENT_ID;
    const clientSecret = process.env.CASHFREE_CLIENT_SECRET;

    if (!clientId || !clientSecret) {
      return res.status(500).json({
        success: false,
        message: "Cashfree API keys are missing."
      });
    }

    const { amount, customer_id, customer_phone } = req.body;

    if (
      typeof amount !== "number" ||
      !Number.isFinite(amount) ||
      amount < 1 ||
      amount > 100000 ||
      !Number.isInteger(amount * 100) ||
      !/^[a-zA-Z0-9_-]{3,50}$/.test(customer_id || "") ||
      !/^[6-9][0-9]{9}$/.test(customer_phone || "")
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment details."
      });
    }

    const orderId = "MS_" + Date.now();

    const response = await fetch(
      "https://sandbox.cashfree.com/pg/orders",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-client-id": clientId,
          "x-client-secret": clientSecret,
          "x-api-version": "2025-01-01"
        },
        body: JSON.stringify({
          order_id: orderId,
          order_amount: amount,
          order_currency: "INR",
          customer_details: {
            customer_id: customer_id,
            customer_phone: customer_phone
          }
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error("Cashfree error:", data);

      return res.status(response.status).json({
        success: false,
        message: "Cashfree could not create the order."
      });
    }

    return res.json({
      success: true,
      order_id: data.order_id,
      payment_session_id: data.payment_session_id,
      order_status: data.order_status
    });

  } catch (error) {
    console.error("Create order error:", error);

    return res.status(500).json({
      success: false,
      message: "Internal server error."
    });
  }
});

app.get("/verify-payment/:order_id", async (req, res) => {
  try {
    const orderId = req.params.order_id;

    if (!/^MS_[0-9]+$/.test(orderId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid Order ID"
      });
    }

    const response = await fetch(
      "https://sandbox.cashfree.com/pg/orders/" +
      encodeURIComponent(orderId) + "/payments",
      {
        method: "GET",
        headers: {
          "x-client-id": process.env.CASHFREE_CLIENT_ID,
          "x-client-secret": process.env.CASHFREE_CLIENT_SECRET,
          "x-api-version": "2025-01-01",
          "Accept": "application/json"
        }
      }
    );

    const payments = await response.json();

    if (!response.ok) {
      return res.status(502).json({
        success: false,
        message: "Could not verify payment"
      });
    }

    const list = Array.isArray(payments) ? payments : [];

    let status = "NOT_PAID";

    if (list.some(p => p.payment_status === "SUCCESS")) {
      status = "PAID";
    } else if (list.some(p => p.payment_status === "PENDING")) {
      status = "PENDING";
    } else if (list.some(p => p.payment_status === "FAILED")) {
      status = "FAILED";
    }

    return res.json({
      success: true,
      order_id: orderId,
      payment_status: status
    });

  } catch (error) {
    console.error("Payment verification error:", error);

    return res.status(500).json({
      success: false,
      message: "Verification server error"
    });
  }
});

app.get("/checkout", (req, res) => {
  res.setHeader("Content-Type", "text/html");

  res.send(`<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Mind Store Payment</title>
  <script src="https://sdk.cashfree.com/js/v3/cashfree.js"></script>
</head>
<body style="font-family:Arial;text-align:center;padding:40px">
  <h2>Mind Store</h2>
  <p>Secure Cashfree Payment</p>
  <button id="pay" style="padding:15px 30px">
    Pay Now
  </button>
  <p id="message"></p>

  <script>
    const sessionId =
      new URLSearchParams(location.search).get("session_id");

    document.getElementById("pay").onclick = async () => {
      if (!sessionId) {
        document.getElementById("message").textContent =
          "Invalid payment session.";
        return;
      }

      try {
        const cashfree = Cashfree({ mode: "sandbox" });

        await cashfree.checkout({
          paymentSessionId: sessionId,
          redirectTarget: "_self"
        });
      } catch (error) {
        document.getElementById("message").textContent =
          "Payment could not be started. Please try again.";
      }
    };
  </script>
</body>
</html>`);
});


const PORT = process.env.PORT || 3000;
