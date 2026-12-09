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

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`Mind Store Backend running on port ${PORT}`);
});
