import { useEffect, useState } from "react";
import { FlatList, Pressable, Text, TextInput, View } from "react-native";
import * as SecureStore from "expo-secure-store";
import { createApiClient } from "@kracs/api-client";

const API = process.env.EXPO_PUBLIC_API_URL || "http://10.0.2.2:4000/api/v1";

export default function HomeScreen() {
  const [email, setEmail] = useState("kabir@kracs.test");
  const [password, setPassword] = useState("Kracs@12345");
  const [products, setProducts] = useState<Array<{ id: string; title: string; pricePaise: number }>>([]);
  const [message, setMessage] = useState("Sign in to load the catalogue. Prices come from the API.");

  useEffect(() => {
    SecureStore.getItemAsync("kracs_access").then(async (token) => {
      if (!token) return;
      const client = createApiClient({ baseUrl: API, getToken: () => token });
      const data = await client.get<{ items: Array<{ id: string; title: string; pricePaise: number }> }>("/products");
      setProducts(data.items);
    }).catch(() => setMessage("Could not reach the API."));
  }, []);

  async function login() {
    const response = await fetch(`${API}/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const body = await response.json();
    if (!response.ok) {
      setMessage(body?.error?.message || "Sign in failed.");
      return;
    }
    await SecureStore.setItemAsync("kracs_access", body.accessToken);
    const client = createApiClient({ baseUrl: API, getToken: () => body.accessToken as string });
    const data = await client.get<{ items: Array<{ id: string; title: string; pricePaise: number }> }>("/products");
    setProducts(data.items);
    setMessage(`${data.items.length} products`);
  }

  return (
    <View style={{ flex: 1, padding: 20, gap: 10 }}>
      <Text style={{ fontSize: 28 }}>KRACS</Text>
      <Text>{message}</Text>
      <TextInput value={email} onChangeText={setEmail} autoCapitalize="none" style={{ borderWidth: 1, borderRadius: 12, padding: 10 }} />
      <TextInput value={password} onChangeText={setPassword} secureTextEntry style={{ borderWidth: 1, borderRadius: 12, padding: 10 }} />
      <Pressable onPress={login} style={{ backgroundColor: "#b84321", borderRadius: 999, padding: 12 }}>
        <Text style={{ color: "white", textAlign: "center" }}>Sign in</Text>
      </Pressable>
      <FlatList
        data={products}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <Text style={{ paddingVertical: 8 }}>{item.title} · ₹{Math.round(item.pricePaise / 100)}</Text>
        )}
      />
    </View>
  );
}
