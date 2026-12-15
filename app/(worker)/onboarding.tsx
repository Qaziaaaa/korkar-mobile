import React, { useState } from "react";
import { useRouter } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import { Camera } from "lucide-react-native";
import { ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ScreenHeader } from "@/components/ui/screen-header";
import { http } from "@/lib/api-client";

export default function WorkerOnboardingScreen() {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [city, setCity] = useState("Peshawar");
  const [bio, setBio] = useState("");
  const [docUri, setDocUri] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const pickDocument = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.8,
    });
    if (!res.canceled && res.assets[0]) {
      setDocUri(res.assets[0].uri);
    }
  };

  const handleSave = async () => {
    setLoading(true);
    try {
      await http.post("/workers/me/onboarding", {
        fullName: fullName.trim(),
        city: city.trim(),
        bio: bio.trim(),
      });
      router.replace("/(worker)/verification-status");
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top"]}>
      <ScreenHeader
        title="Worker Onboarding"
        subtitle="Complete your profile to get verified"
        showBack
      />
      <ScrollView contentContainerClassName="p-4 gap-4 pb-10">
        <Card className="gap-4">
          <Input
            label="Full Name (as on CNIC)"
            placeholder="e.g. Muhammad Tariq"
            value={fullName}
            onChangeText={setFullName}
          />
          <Input
            label="City"
            placeholder="e.g. Peshawar"
            value={city}
            onChangeText={setCity}
          />
          <Input
            label="Experience & Skills Bio"
            placeholder="5+ years in AC, electrical & plumbing..."
            multiline
            value={bio}
            onChangeText={setBio}
          />
          <View>
            <Button variant="outline" onPress={pickDocument}>
              <Camera size={16} color="#0F766E" />
              <Text className="text-xs font-bold text-teal">
                {docUri ? "CNIC Photo Attached ✓" : "Upload CNIC / Document"}
              </Text>
            </Button>
          </View>
          <Button size="lg" loading={loading} onPress={handleSave}>
            Submit for Verification
          </Button>
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

