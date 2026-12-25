/*
 * React Native hands out its components through lazy getters, so with a cold Jest cache (CI, a fresh
 * clone, a dependency change) their Babel compile happened inside the first test of each file and used
 * up that test's 5 s. Loaded here instead: tests keep the default limit and measure only themselves.
 */
import { createRef } from "react";
import { render } from "@testing-library/react-native";
import { ActivityIndicator, Animated, FlatList, Image, KeyboardAvoidingView, Modal, Pressable, ScrollView, SectionList, Text, TextInput, View } from "react-native";

beforeAll(async () => {
  const view = await render(
    <KeyboardAvoidingView>
      <Modal visible>
        <ScrollView ref={createRef()} horizontal>
          <Pressable accessibilityRole="button">
            <Text>.</Text>
          </Pressable>
        </ScrollView>
      </Modal>
      <FlatList data={[1]} renderItem={() => <TextInput />} />
      <SectionList sections={[{ data: [1] }]} renderItem={() => <Image />} />
      <Animated.View>
        <ActivityIndicator />
      </Animated.View>
      <View />
    </KeyboardAvoidingView>,
  );
  await view.unmount();
}, 60_000);
