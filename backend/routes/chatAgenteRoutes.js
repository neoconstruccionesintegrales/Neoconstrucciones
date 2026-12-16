const express = require("express");
const router = express.Router();
const { procesarMensaje } = require("../controllers/chatAgenteController");

router.post("/", procesarMensaje);

module.exports = router;