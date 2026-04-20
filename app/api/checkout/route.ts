import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { z } from "zod";

export const runtime = "nodejs";

const checkoutBodySchema = z.object({
  email: z.string().email().optional().nullable()
});

function buildFallbackCheckoutUrl({
  userId,
  email,
  productId,
  successUrl
}: {
  userId: string;
  email?: string | null;
  productId: string;
  successUrl: string;
}) {
  const baseUrl = productId.startsWith("http")
    ? productId
    : `https://checkout.lemonsqueezy.com/buy/${productId}`;

  const checkoutUrl = new URL(baseUrl);
  checkoutUrl.searchParams.set("checkout[custom][user_id]", userId);
  checkoutUrl.searchParams.set("checkout[embed]", "1");
  checkoutUrl.searchParams.set("checkout[media]", "0");
  checkoutUrl.searchParams.set("checkout[logo]", "0");
  checkoutUrl.searchParams.set("checkout[success_url]", successUrl);

  if (email) {
    checkoutUrl.searchParams.set("checkout[email]", email);
  }

  return checkoutUrl.toString();
}

export async function POST(request: Request) {
  const { userId } = await auth();

  if (!userId) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const parsedBody = checkoutBodySchema.safeParse(await request.json().catch(() => ({})));

  if (!parsedBody.success) {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const productId = process.env.NEXT_PUBLIC_LEMON_SQUEEZY_PRODUCT_ID;

  if (!productId) {
    return NextResponse.json({ error: "Checkout is not configured." }, { status: 500 });
  }

  const storeId = process.env.NEXT_PUBLIC_LEMON_SQUEEZY_STORE_ID;
  const apiKey = process.env.LEMON_SQUEEZY_API_KEY;
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  const successUrl = `${appUrl}/dashboard?checkout=success`;

  if (storeId && apiKey && /^\d+$/.test(storeId) && /^\d+$/.test(productId)) {
    const response = await fetch("https://api.lemonsqueezy.com/v1/checkouts", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/vnd.api+json",
        Accept: "application/vnd.api+json"
      },
      body: JSON.stringify({
        data: {
          type: "checkouts",
          attributes: {
            checkout_data: {
              email: parsedBody.data.email,
              custom: {
                user_id: userId
              }
            },
            checkout_options: {
              embed: true,
              media: false,
              logo: false
            },
            product_options: {
              redirect_url: successUrl
            }
          },
          relationships: {
            store: {
              data: {
                type: "stores",
                id: storeId
              }
            },
            variant: {
              data: {
                type: "variants",
                id: productId
              }
            }
          }
        }
      })
    }).catch(() => null);

    if (response?.ok) {
      const payload = (await response.json()) as {
        data?: {
          attributes?: {
            url?: string;
          };
        };
      };

      const checkoutUrl = payload.data?.attributes?.url;

      if (checkoutUrl) {
        return NextResponse.json({ checkoutUrl });
      }
    }
  }

  const fallbackCheckoutUrl = buildFallbackCheckoutUrl({
    userId,
    email: parsedBody.data.email,
    productId,
    successUrl
  });

  return NextResponse.json({ checkoutUrl: fallbackCheckoutUrl });
}
