exports.configurations = {
userSession: [],
sessionTimeout: 30000,
// 900000, // for 15 minutes
// 1800000 for 30 minutes
PublicRoutes : [
    "/api/v1/auth/login",
    "/api/v1/auth/resetPassword",
  ],
  Database: {
    username: "root",
    password: "root",
    databaseName: "mm",
    host: "localhost",
    dialect: "mysql",
  },

  port :{
    port :5002
  },

  jwtSecret: "a3d8ab6ee2ee040ed607eedd9a5eedd9a5f9a7371b43337a66ce0966a683d71",
  jwtLifetime: "1d",
    url : "https://rmcportal-accord-soft.com/"
}