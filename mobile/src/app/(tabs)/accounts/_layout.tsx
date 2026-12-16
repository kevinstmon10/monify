import { Stack } from "expo-router";
import { tabStack } from "../../../nav";

export default function TabStack() {
  return <Stack screenOptions={tabStack()} />;
}
