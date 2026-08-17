import { useEffect, useState } from "react";
import { supabase } from "../supabase";
import { useNavigate, useSearchParams } from "react-router-dom";
import usageIcons from "../data/usageIcons";
import ImageUploader from "../components/ImageUpload";
import PageLoader from "../components/PageLoader";
import { deleteStorageFile } from "../utils/supabaseHelpers";
import { generateSlug } from "../utils/slug";
import { toastSuccess, toastError, toastWarning } from "../components/Toast";

const AddProduct = () => {
  const [searchParams] = useSearchParams();
  const productId = searchParams.get("id");
  const isEdit = Boolean(productId);

  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [formLoading, setFormLoading] = useState(isEdit);
  const [pageLoading, setPageLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  /* CATEGORY + SUBCATEGORY */
  const [categories, setCategories] = useState([]);
  const [subcategories, setSubcategories] = useState([]);
  const [filteredSubcategories, setFilteredSubcategories] = useState([]);
  const [categoryId, setCategoryId] = useState("");
  const [subcategoryId, setSubcategoryId] = useState("");

  /* HERO */
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [subtitle, setSubtitle] = useState("");
  const [heroImage, setHeroImage] = useState("");

  /* OVERVIEW */
  const [overview, setOverview] = useState("");
  const [overviewImage, setOverviewImage] = useState("");

  /* USAGE (MULTI SELECT) */
  const [usageAreas, setUsageAreas] = useState([]);

  /* APPLICATION IMAGES */
  const [applications, setApplications] = useState([]);

  /* FINISH OPTIONS */
  const [finishes, setFinishes] = useState([""]);
  const addFinish = () => setFinishes([...finishes, ""]);
  const removeFinish = (index) => setFinishes(finishes.filter((_, i) => i !== index));

  /* SPECIFICATIONS */
  const [specs, setSpecs] = useState([{ label: "", value: "" }]);
  const addSpec = () => setSpecs([...specs, { label: "", value: "" }]);
  const removeSpec = (index) => setSpecs(specs.filter((_, i) => i !== index));

  const normalizeTextList = (items = []) =>
    [...new Set((items || []).map((item) => String(item).trim()).filter(Boolean))];

  const isSlugUnique = async () => {
    const normalizedSlug = slug.trim();
    if (!normalizedSlug) return false;

    let query = supabase.from("products").select("id").eq("slug", normalizedSlug);
    if (isEdit) query = query.neq("id", Number(productId));

    const { data, error } = await query;
    return !error && Array.isArray(data) && data.length === 0;
  };

  /* LOAD CATEGORIES + SUBCATEGORIES */
  useEffect(() => {
    const loadPageData = async () => {
      setPageLoading(true);

      try {
        const [categoriesResponse, subcategoriesResponse] = await Promise.all([
          supabase.from("categories").select("id, title"),
          supabase.from("subcategories").select("id, title, category_id"),
        ]);

        if (categoriesResponse.error) throw categoriesResponse.error;
        if (subcategoriesResponse.error) throw subcategoriesResponse.error;

        setCategories(categoriesResponse.data || []);
        setSubcategories(subcategoriesResponse.data || []);

        if (isEdit) {
          setFormLoading(true);

          const { data, error } = await supabase
            .from("products")
            .select(`
              id,
              name,
              slug,
              hero_subtitle,
              overview,
              subcategory_id,
              subcategories ( category_id ),
              product_images ( image_url, image_type ),
              product_usage ( usage_title ),
              product_specifications ( spec_key, spec_value ),
              product_finishes ( finish_name )
            `)
            .eq("id", productId)
            .single();

          if (error || !data) {
            toastError("Failed to load product", error?.message || "Please try again.");
            setFormLoading(false);
            return;
          }

          const productImages = data.product_images || [];
          setName(data.name || "");
          setSlug(data.slug || "");
          setSubtitle(data.hero_subtitle || "");
          setOverview(data.overview || "");
          setSubcategoryId(data.subcategory_id || "");
          setCategoryId(data.subcategories?.category_id || "");
          setFinishes(
            data.product_finishes?.length
              ? data.product_finishes.map((f) => f.finish_name)
              : [""]
          );

          const hero = productImages.find((i) => i.image_type === "hero");
          setHeroImage(hero?.image_url || "");
          setInitialHeroImage(hero?.image_url || "");

          const overviewImg = productImages.find((i) => i.image_type === "product");
          setOverviewImage(overviewImg?.image_url || "");
          setInitialOverviewImage(overviewImg?.image_url || "");

          const gallery = [...new Set(
            (productImages
              .filter((i) => i.image_type === "gallery")
              .map((i) => i.image_url) || [])
              .filter(Boolean)
          )];
          setApplications(gallery);
          setInitialGallery(gallery);

          setUsageAreas([...new Set((data.product_usage?.map((u) => u.usage_title) || []).filter(Boolean))]);

          setSpecs(
            data.product_specifications?.length
              ? [...new Map(
                  data.product_specifications.map((s) => [
                    `${(s.spec_key || "").trim()}::${(s.spec_value || "").trim()}`,
                    { label: s.spec_key, value: s.spec_value }
                  ])
                ).values()]
              : [{ label: "", value: "" }]
          );

          setFormLoading(false);
        }
      } catch (error) {
        toastError("Failed to load form data", error?.message || "Please try again.");
      } finally {
        setPageLoading(false);
      }
    };

    loadPageData();
  }, [isEdit, productId]);

  /* FILTER SUBCATEGORIES */
  useEffect(() => {
    if (!categoryId) {
      setFilteredSubcategories([]);
      setSubcategoryId("");
      return;
    }

    setFilteredSubcategories(
      subcategories.filter(
        (s) => String(s.category_id) === String(categoryId)
      )
    );
  }, [categoryId, subcategories]);

  /* TOGGLE USAGE */
  const toggleUsage = (usage) => {
    setUsageAreas((prev) =>
      prev.includes(usage)
        ? prev.filter((u) => u !== usage)
        : [...prev, usage]
    );
  };

  useEffect(() => {
    if (!isEdit) return;

    const loadProduct = async () => {
      setFormLoading(true);
      const { data, error } = await supabase
        .from("products")
        .select(`
          id,
          name,
          slug,
          hero_subtitle,
          overview,
          subcategory_id,
          subcategories ( category_id ),
          product_images ( image_url, image_type ),
          product_usage ( usage_title ),
          product_specifications ( spec_key, spec_value ),
          product_finishes ( finish_name )
        `)
        .eq("id", productId)
        .single();

      if (error || !data) {
        toastError("Failed to load product", error?.message || "Please try again.");
        setFormLoading(false);
        return;
      }

      const productImages = data.product_images || [];
      setName(data.name || "");
      setSlug(data.slug || "");
      setSubtitle(data.hero_subtitle || "");
      setOverview(data.overview || "");
      setSubcategoryId(data.subcategory_id || "");
      setCategoryId(data.subcategories?.category_id || "");
      setFinishes(
        data.product_finishes?.length
          ? data.product_finishes.map((f) => f.finish_name)
          : [""]
      );

      const hero = productImages.find((i) => i.image_type === "hero");
      setHeroImage(hero?.image_url || "");
      setInitialHeroImage(hero?.image_url || "");

      const overviewImg = productImages.find((i) => i.image_type === "product");
      setOverviewImage(overviewImg?.image_url || "");
      setInitialOverviewImage(overviewImg?.image_url || "");

      const gallery = productImages
        .filter((i) => i.image_type === "gallery")
        .map((i) => i.image_url);
      setApplications(gallery);
      setInitialGallery(gallery);

      setUsageAreas(data.product_usage?.map((u) => u.usage_title) || []);

      setSpecs(
        data.product_specifications?.length
          ? data.product_specifications.map((s) => ({
              label: s.spec_key,
              value: s.spec_value,
            }))
          : [{ label: "", value: "" }]
      );

      setFormLoading(false);
    };

    loadProduct();
  }, [isEdit, productId]);

  const [initialHeroImage, setInitialHeroImage] = useState("");
  const [initialOverviewImage, setInitialOverviewImage] = useState("");
  const [initialGallery, setInitialGallery] = useState([]);

  const submit = async () => {
    if (saving) return;
    setSaving(true);

    const normalizedSlug = slug.trim();
    const normalizedName = name.trim();
    const normalizedSubtitle = subtitle.trim();
    const normalizedOverview = overview.trim();

    if (!categoryId || !subcategoryId) {
      toastWarning("Missing category", "Please select a category and subcategory.");
      setStep(1);
      setSaving(false);
      return;
    }

    if (!normalizedName || !normalizedSlug) {
      toastWarning("Missing fields", "Product name and slug are required.");
      setStep(2);
      setSaving(false);
      return;
    }

    const unique = await isSlugUnique();
    if (!unique) {
      toastWarning("Duplicate slug", "A product with this slug already exists.");
      setSaving(false);
      return;
    }

    if (!heroImage) {
      toastWarning("Hero image missing", "Upload a hero image before saving.");
      setStep(2);
      setSaving(false);
      return;
    }

    try {
      let product;

      if (isEdit) {
        const { data, error } = await supabase
          .from("products")
          .update({
            name: normalizedName,
            slug: normalizedSlug,
            hero_subtitle: normalizedSubtitle || null,
            overview: normalizedOverview || null,
            subcategory_id: subcategoryId,
          })
          .eq("id", Number(productId))
          .select()
          .single();

        if (error) throw error;
        product = data;

        const imageUrls = [initialHeroImage, initialOverviewImage, ...initialGallery].filter(Boolean);
        const removedUrls = imageUrls.filter((url) => {
          if (url === heroImage || url === overviewImage) return false;
          if (initialGallery.includes(url) && applications.includes(url)) return false;
          return true;
        });

        for (const url of removedUrls) {
          try {
            await deleteStorageFile(url);
          } catch (error) {
            console.warn("Could not remove old product image", error.message);
          }
        }

        const productIdValue = Number(productId);
        await supabase.from("product_images").delete().eq("product_id", productIdValue);
        await supabase.from("product_usage").delete().eq("product_id", productIdValue);
        await supabase.from("product_specifications").delete().eq("product_id", productIdValue);
        await supabase.from("product_finishes").delete().eq("product_id", productIdValue);
      } else {
        const { data, error } = await supabase
          .from("products")
          .insert([
            {
              subcategory_id: subcategoryId,
              name: normalizedName,
              slug: normalizedSlug,
              hero_subtitle: normalizedSubtitle || null,
              overview: normalizedOverview || null,
              application: "",
              status: "active"
            }
          ])
          .select()
          .single();

        if (error) throw error;
        product = data;
      }

      const productIdValue = product.id;

      const normalizedApplications = normalizeTextList(applications || []);

      const imageRows = [];
      if (heroImage?.trim()) {
        imageRows.push({ product_id: productIdValue, image_url: heroImage.trim(), image_type: "hero", sort_order: 0 });
      }
      if (overviewImage?.trim()) {
        imageRows.push({ product_id: productIdValue, image_url: overviewImage.trim(), image_type: "product", sort_order: 1 });
      }
      if (normalizedApplications.length) {
        normalizedApplications.forEach((url, i) => {
          imageRows.push({
            product_id: productIdValue,
            image_url: url,
            image_type: "gallery",
            sort_order: i + 2,
          });
        });
      }

      const uniqueImageRows = [...new Map(
        imageRows.map((row) => [`${row.product_id}::${row.image_type}::${row.image_url}`, row])
      ).values()];

      if (uniqueImageRows.length) {
        const { error: imageError } = await supabase.from("product_images").insert(uniqueImageRows);
        if (imageError) throw imageError;
      }

      const usageRows = normalizeTextList(usageAreas || [])
        .map((u) => ({ product_id: productIdValue, usage_title: u }));

      if (usageRows.length) {
        const { error: usageError } = await supabase.from("product_usage").insert(usageRows);
        if (usageError) throw usageError;
      }

      const finishRows = normalizeTextList(finishes || [])
        .map((f) => ({ product_id: productIdValue, finish_name: f }));

      if (finishRows.length) {
        const { error: finishError } = await supabase.from("product_finishes").insert(finishRows);
        if (finishError) throw finishError;
      }

      const uniqueSpecs = [...new Map(
        (specs || [])
          .filter((s) => s.label?.trim() && s.value?.trim())
          .map((s) => [
            `${s.label.trim()}::${s.value.trim()}`,
            { label: s.label.trim(), value: s.value.trim() }
          ])
      ).values()];

      const specRows = uniqueSpecs.map((s) => ({
        product_id: productIdValue,
        spec_key: s.label,
        spec_value: s.value,
      }));

      const uniqueSpecRows = [...new Map(
        specRows.map((row) => [`${row.product_id}::${row.spec_key}::${row.spec_value}`, row])
      ).values()];

      if (uniqueSpecRows.length) {
        const { error: specError } = await supabase.from("product_specifications").insert(uniqueSpecRows);
        if (specError) throw specError;
      }

      toastSuccess("Saved successfully", isEdit ? "Product updated." : "Product created.");
      navigate("/admin/manage-products");
    } catch (err) {
      console.error("Save failed:", err);
      toastError("Save failed", err?.message || "Unable to save product.");
    } finally {
      setSaving(false);
    }
  };

  if (pageLoading) return <PageLoader />;

  return (
    <div className="max-w-4xl bg-white p-8 rounded-xl shadow">
      <h2 className="text-2xl font-semibold mb-6">
        {isEdit ? `Edit Product${name ? `: ${name}` : ""}` : "Add Product"}
      </h2>

      {formLoading && <p className="mb-6 text-sm text-gray-500">Loading product...</p>}


      {/* STEP INDICATOR */}
      <div className="relative mb-12">
        <div className="absolute top-4 left-0 right-0 h-[2px] bg-gray-200" />
        <div
          className="absolute top-4 left-0 h-[2px] bg-lime-500 transition-all"
          style={{ width: `${(step - 1) * 16.66}%` }}
        />

        <div className="relative flex justify-between">
          {["Category", "Hero", "Overview", "Usage", "Images", "Finishes", "Specs"].map(
            (label, i) => (
              <div key={i} className="flex flex-col items-center">
                <div
                  className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-semibold
                  ${step >= i + 1 ? "bg-lime-500 text-white" : "bg-gray-200"}`}
                >
                  {i + 1}
                </div>
                <span className="text-xs mt-2">{label}</span>
              </div>
            )
          )}
        </div>
      </div>

      {/* STEP 1 CATEGORY */}
      {step === 1 && (
        <div className="space-y-4">
          <select
            className="w-full border px-4 py-2 rounded"
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
          >
            <option value="">Select Category</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.title}</option>
            ))}
          </select>

          <select
            className="w-full border px-4 py-2 rounded"
            value={subcategoryId}
            onChange={(e) => setSubcategoryId(e.target.value)}
            disabled={!categoryId}
          >
            <option value="">Select Subcategory</option>
            {filteredSubcategories.map((s) => (
              <option key={s.id} value={s.id}>{s.title}</option>
            ))}
          </select>

          <div className="flex justify-between">
            <button className="text-gray-500 hover:underline" disabled>
              Back
            </button>
            <button
              onClick={() => setStep(2)}
              disabled={!subcategoryId}
              className="bg-lime-500 text-white px-6 py-2 rounded disabled:opacity-50"
            >
              Next
            </button>
          </div>
        </div>
      )}

      {/* STEP 2 HERO */}
      {step === 2 && (
        <div className="space-y-4">
          <input
            className="w-full border px-4 py-2 rounded"
            placeholder="Product Name"
            value={name}                     
            onChange={(e) => {
              setName(e.target.value);
              if (!slugTouched) setSlug(generateSlug(e.target.value));
            }}
          />

          <input
            className="w-full border px-4 py-2 rounded"
            placeholder="Slug"
            value={slug}
            onChange={(e) => {
              setSlugTouched(true);
              setSlug(generateSlug(e.target.value));
            }}
          />

          <input
            className="w-full border px-4 py-2 rounded"
            placeholder="Subtitle" value={subtitle}
            onChange={(e) => setSubtitle(e.target.value)}
          />

          <ImageUploader
            label="Hero Image"
            value={heroImage}
            onChange={setHeroImage}
            folder="hero"
          />


          <div className="flex justify-between">
            <button
              onClick={() => setStep(1)}
              className="text-gray-500 hover:underline"
            >
              Back
            </button>
            <button
              onClick={() => setStep(3)}
              disabled={!name || !slug}
              className="bg-lime-500 text-white px-6 py-2 rounded"
            >
              Next
            </button>
          </div>
        </div>
      )}

      {/* STEP 3 OVERVIEW */}
      {step === 3 && (
        <div className="space-y-4">
          <textarea
            className="w-full border px-4 py-2 rounded"
            rows={4}
            placeholder="Overview"
            value={overview}
            onChange={(e) => setOverview(e.target.value)}
          />

          <ImageUploader
            label="Overview Image"
            value={overviewImage}
            onChange={setOverviewImage}
            folder="overview"
          />



          <div className="flex justify-between">
            <button
              onClick={() => setStep(2)}
              className="text-gray-500 hover:underline"
            >
              Back
            </button>
            <button
              onClick={() => setStep(4)}
              className="bg-lime-500 text-white px-6 py-2 rounded"
            >
              Next
            </button>
          </div>
        </div>
      )}

      {/* STEP 4 USAGE (ICONS) */}
      {step === 4 && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            {Object.entries(usageIcons).map(([label, icon]) => {
              const active = usageAreas.includes(label);
              return (
                <button
                  key={label}
                  type="button"
                  onClick={() => toggleUsage(label)}
                  className={`flex items-center gap-3 border px-4 py-3 rounded
                    ${active
                      ? "bg-lime-50 border-lime-500 text-lime-700"
                      : "border-gray-300 text-gray-600"}
                  `}
                >
                  <i className={`fa-solid ${icon}`} />
                  {label}
                </button>
              );
            })}
          </div>

          <div className="flex justify-between">
            <button
              onClick={() => setStep(3)}
              className="text-gray-500 hover:underline"
            >
              Back
            </button>
            <button
              onClick={() => setStep(5)}
              disabled={usageAreas.length === 0}
              className="bg-lime-500 text-white px-6 py-2 rounded disabled:opacity-50"
            >
              Next
            </button>
          </div>
        </div>
      )}

      {/* STEP 5 APPLICATION IMAGES */}
      {step === 5 && (
        <div className="space-y-4">
          <ImageUploader
            label="Application / Gallery Images"
            value={applications.filter(Boolean)}
            onChange={(urls) => setApplications(urls)}
            folder="gallery"
            multiple
          />


          <div className="flex justify-between">
            <button
              onClick={() => setStep(4)}
              className="text-gray-500 hover:underline"
            >
              Back
            </button>
            <button
              onClick={() => setStep(6)}
              className="bg-lime-500 text-white px-6 py-2 rounded"
            >
              Next
            </button>
          </div>
        </div>
      )}
      {/* STEP 6 FINISH OPTIONS */}
      {step === 6 && (
        <div className="space-y-4">
          {finishes.map((f, i) => (
            <div key={i} className="flex gap-3">
              <input
                className="w-full border px-4 py-2 rounded"
                placeholder="Finish name (e.g. Polished)"
                value={f}
                onChange={(e) => {
                  const copy = [...finishes];
                  copy[i] = e.target.value;
                  setFinishes(copy);
                }}
              />
              {finishes.length > 1 && (
                <button
                  type="button"
                  onClick={() => removeFinish(i)}
                  className="text-red-500"
                >
                  ?
                </button>
              )}
            </div>
          ))}

          <button
            onClick={addFinish}
            className="bg-gray-100 px-4 py-2 rounded"
          >
            + Add Finish
          </button>

          <div className="flex justify-between">
            <button
              onClick={() => setStep(5)}
              className="text-gray-500 hover:underline"
            >
              Back
            </button>
            <button
              onClick={() => setStep(7)}
              className="bg-lime-500 text-white px-6 py-2 rounded"
            >
              Next
            </button>
          </div>
        </div>
      )}

      {/* STEP 7 SPECIFICATIONS */}
      {step === 7 && (
        <div className="space-y-4">
          {specs.map((s, i) => (
            <div key={i} className="flex gap-3 items-center">
              <input
                className="w-full border px-4 py-2 rounded"
                placeholder="Label"
                value={s.label}
                onChange={(e) => {
                  const copy = [...specs];
                  copy[i].label = e.target.value;
                  setSpecs(copy);
                }}
              />

              <input
                className="w-full border px-4 py-2 rounded"
                placeholder="Value"
                value={s.value}
                onChange={(e) => {
                  const copy = [...specs];
                  copy[i].value = e.target.value;
                  setSpecs(copy);
                }}
              />

              {/* ? DELETE ICON */}
              {specs.length > 1 && (
                <button
                  type="button"
                  onClick={() => removeSpec(i)}
                  className="text-red-500 hover:text-red-700"
                  title="Remove specification"
                >
                  ?
                </button>
              )}
            </div>
          ))}

          <button
            onClick={addSpec}
            className="bg-gray-100 px-4 py-2 rounded"
          >
            + Add Specification
          </button>

          <div className="flex justify-between">
            <button
              onClick={() => setStep(6)}
              className="text-gray-500 hover:underline"
            >
              Back
            </button>
            <button
              onClick={submit}
              disabled={saving}
              className="bg-lime-500 text-white px-6 py-2 rounded disabled:opacity-50"
            >
              {saving ? "Saving..." : isEdit ? "Update Product" : "Save Product"}
            </button>
          </div>
        </div>
      )}


    </div>
  );
};

export default AddProduct;




