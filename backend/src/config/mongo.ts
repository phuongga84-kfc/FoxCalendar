export function mongoConfig(env: NodeJS.ProcessEnv) {
  const uri = env.MONGODB_URI?.trim();
  const user = env.MONGODB_USERNAME,
    pass = env.MONGODB_PASSWORD;
  const dbName = env.MONGODB_DATABASE?.trim() || "foxcalendar";
  if (
    !uri ||
    !/^mongodb(?:\+srv)?:\/\//.test(uri) ||
    !/^[-a-zA-Z0-9_]+$/.test(dbName)
  )
    throw Error("Kiểm tra MONGODB_URI và MONGODB_DATABASE");
  if (Boolean(user) !== Boolean(pass))
    throw Error("Phải cung cấp đủ MONGODB_USERNAME và MONGODB_PASSWORD");
  return {
    uri: user ? uri.replace(/^(mongodb(?:\+srv)?:\/\/)[^/]*@/, "$1") : uri,
    options: {
      dbName,
      serverSelectionTimeoutMS: 10000,
      ...(user ? { user, pass } : {}),
    },
  };
}
