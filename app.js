// ---------- IMPORTACIONES ----------
import express from "express";
import mysql from "mysql2/promise";
import bodyParser from "body-parser";
import cors from "cors";
import jwt from "jsonwebtoken";
import path from "path";
import { fileURLToPath } from "url";
import { MongoClient } from "mongodb"; // conexión a Mongo

// ---------- CONFIGURACIÓN BASE ----------
const app = express();
app.use(bodyParser.json());
app.use(express.static("public"));
app.use(cors());
app.use(express.json());

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SECRET_KEY = "clave_secreta_123";

// ---------- VARIABLES GLOBALES ----------
let dbSource = "mysql"; // o "mongo" → se puede cambiar desde el dashboard
let mongoDB;

// ---------- CONEXIÓN MYSQL ----------
const db = await mysql.createPool({
  host: "localhost",
  user: "root",
  password: "40418860", // cambiá según tu configuración
  database: "empresa",
  decimalNumbers: true,
});
console.log("Conectado a MySQL");

// ---------- CONEXIÓN MONGO ----------
const mongoURI = "mongodb://localhost:27017";
const mongoClient = new MongoClient(mongoURI);

async function conectarMongo() {
  try {
    await mongoClient.connect();
    mongoDB = mongoClient.db("empresa_mongo");
    console.log("Conectado a MongoDB");
  } catch (err) {
    console.error("Error al conectar con MongoDB:", err);
  }
}
conectarMongo();

// ---------- LOGIN ----------
app.post("/login", async (req, res) => {
  const { username, password } = req.body;

  try {
    const [rows] = await db.query(
      "SELECT * FROM Usuarios WHERE username = ? AND password = ?",
      [username, password]
    );

    if (rows.length > 0) {
      const token = jwt.sign({ username }, SECRET_KEY, { expiresIn: "1h" });
      res.json({ success: true, token, redirect: "/dashboard.html" });
    } else {
      res.json({ success: false, message: "Usuario o contraseña incorrectos" });
    }
  } catch (err) {
    console.error("Error en /login:", err);
    res.status(500).json({ success: false, message: "Error interno del servidor" });
  }
});

// ---------- CAMBIO DE BASE DE DATOS ----------
app.post("/cambiarBD", (req, res) => {
  const { origen } = req.body;
  if (origen === "mysql" || origen === "mongo") {
    dbSource = origen;
    console.log("🔄 Base de datos cambiada a:", dbSource);
    res.json({ success: true, message: `Base de datos cambiada a ${origen}` });
  } else {
    res.status(400).json({ success: false, message: "Origen inválido" });
  }
});

// ---------- MIDDLEWARE TOKEN ----------
function verificarToken(req, res, next) {
  const authHeader = req.headers["authorization"];
  const token = authHeader && authHeader.split(" ")[1];
  if (!token) return res.status(403).json({ message: "Token requerido" });

  jwt.verify(token, SECRET_KEY, (err, user) => {
    if (err) return res.status(403).json({ message: "Token inválido" });
    req.user = user;
    next();
  });
}

// ---------- RUTAS PROTEGIDAS ----------
app.get("/empleados", verificarToken, async (req, res) => {
  try {
    if (dbSource === "mysql") {
      const [rows] = await db.query("SELECT * FROM Empleado");
      res.json(rows);
    } else if (dbSource === "mongo") {
      const empleados = await mongoDB.collection("empleados").find().toArray();
      res.json(empleados);
    }
  } catch (err) {
    console.error("Error en /empleados:", err);
    res.status(500).json({ message: "Error al obtener empleados" });
  }
});

app.get("/productos", verificarToken, async (req, res) => {
  try {
    if (dbSource === "mysql") {
      const [rows] = await db.query("SELECT * FROM Producto");
      res.json(rows);
    } else if (dbSource === "mongo") {
      const productos = await mongoDB.collection("productos").find().toArray();
      res.json(productos);
    }
  } catch (err) {
    console.error("Error en /productos:", err);
    res.status(500).json({ message: "Error al obtener productos" });
  }
});

// ---------- PÁGINAS ----------
app.get("/", (req, res) =>
  res.sendFile(path.join(__dirname, "public", "login.html"))
);
app.get("/dashboard.html", (req, res) =>
  res.sendFile(path.join(__dirname, "public", "dashboard.html"))
);

// ---------- INICIO DEL SERVIDOR ----------
app.listen(3000, () => console.log("Servidor corriendo en http://localhost:3000"));

