import { initFirebase, getDb } from "../firebase/admin.js";

const products = [
  {
    id: "demo-laptop",
    name: "Laptop de demostración",
    description: "Laptop de prueba para consultas del catálogo.",
    category: "Laptops",
    price: 2500,
    stock: 5,
    active: true,
  },
  {
    id: "demo-mouse",
    name: "Mouse inalámbrico de demostración",
    description: "Mouse inalámbrico de prueba.",
    category: "Accesorios",
    price: 45,
    stock: 20,
    active: true,
  },
  {
    id: "demo-keyboard",
    name: "Teclado mecánico de demostración",
    description: "Teclado mecánico de prueba.",
    category: "Accesorios",
    price: 150,
    stock: 8,
    active: true,
  },
];

async function seedProducts(): Promise<void> {
  await initFirebase();

  const db = getDb();
  const batch = db.batch();

  for (const product of products) {
    const { id, ...data } = product;

    batch.set(db.collection("products").doc(id), {
      ...data,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  }

  await batch.commit();
  console.log(`Catálogo de demostración cargado: ${products.length} productos.`);
}

seedProducts().catch((error) => {
  console.error("Error cargando productos:", error);
  process.exitCode = 1;
});
