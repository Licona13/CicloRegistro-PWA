# CICLOREGISTRO PWA — 2.º Reto Bike Izúcar 2026

Prototipo funcional de Aplicación Web Progresiva (PWA) para la gestión centralizada de inscripciones, categorías parametrizables, control de cupos, asignación transaccional de dorsales sin colisiones, validación manual de pagos, entrega única de kits, comprobantes, reportes exportables, tarjeta promocional personalizada y consulta controlada sin conexión.

---

## Stack Tecnológico

- **Frontend PWA:** React 18 + Vite + React Router + Service Worker + IndexedDB
- **Backend API REST:** Node.js + Express + JWT + `scrypt` + ExcelJS + PDFKit
- **Base de datos:** MySQL / MariaDB (`InnoDB`, transacciones ACID, `SELECT ... FOR UPDATE`, restricciones `UNIQUE`)

---

## Arranque Rápido

1. **Base de datos (XAMPP MySQL activo en puerto `3306`):**
   ```powershell
   C:\xampp\mysql\bin\mysql.exe --default-character-set=utf8mb4 -u root < database\schema.sql
   C:\xampp\mysql\bin\mysql.exe --default-character-set=utf8mb4 -u root < database\seed.sql
   ```
2. **Backend:**
   ```powershell
   npm --prefix backend install
   npm --prefix backend start
   ```
3. **Frontend PWA:**
   ```powershell
   npm --prefix frontend install
   npm --prefix frontend run dev
   ```
   Abrir `http://localhost:5173`.
4. **Pruebas automatizadas (`CP-01` a `CP-18` + unitarias):**
   ```powershell
   npm --prefix backend test
   ```

---

## Documentación por Etapas (`docs/`)

1. [01-analisis.md](docs/01-analisis.md) — Planteamiento del problema, actores, requerimientos (`RF`/`RNF`), reglas de negocio (`RN`) y respuestas de análisis.
2. [02-diseno.md](docs/02-diseno.md) — Arquitectura por capas, máquina de estados, casos de uso (`CU-01` a `CU-12`), diagramas de secuencia/flujo y MER.
3. [03-base-de-datos.md](docs/03-base-de-datos.md) — Modelo lógico, diccionario de datos y carga en MySQL.
4. [05-pruebas.md](docs/05-pruebas.md) — Plan de pruebas, resultados ejecutados (`19/19`) e incidencias corregidas.
5. [06-manuales.md](docs/06-manuales.md) — Manual de instalación, manual técnico, manual de usuario y guía de demostración.
