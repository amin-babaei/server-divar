import bcrypt from "bcryptjs";

export const users = [
  {
    name: "Saheb mohamadi",
    email: "saheb.example@gmail.com",
    password: bcrypt.hashSync("12345", 8),
    phoneNumber: "09180000001",
    isAdmin: true,
  },
  {
    name: "John",
    email: "user2@example.com",
    password: bcrypt.hashSync("1234", 8),
    isAdmin: false,
    phoneNumber: "09181230002",
  },
];
