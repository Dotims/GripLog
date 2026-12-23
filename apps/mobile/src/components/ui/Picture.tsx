import { Image, type ImageProps } from "expo-image";

/** A picture whose words are said by the element around it: on the web it gets an empty alt. */
export function Picture(props: ImageProps) {
  return <Image accessibilityLabel="" {...props} />;
}
